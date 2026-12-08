/* eslint-disable @typescript-eslint/no-require-imports */
/*
 * GreenShare CON-002 - automated slot-based concurrency regression.
 *
 * Run from the project root while `npm run dev` is running:
 *   node temporary/concurrent-reservations-slots.cjs
 *
 * Prerequisites: `playwright` + installed Chromium (from existing CON-001),
 * Firebase service account at firebase-service-account.json, test demo accounts.
 *
 * WARNING: This test WRITES to the configured Firebase project. It creates
 * two uniquely identified temporary stock=1 equipment documents, signs in as
 * Worker 1/Worker 2, submits genuine booking requests at a network barrier,
 * checks Firestore counters and removes ONLY the created test records.
 *
 * Scenarios:
 * A - Both Workers book 2 Feb 2027 Afternoon: exactly one may succeed.
 * B - Worker 1 books 1 Feb Afternoon (returns 2 Feb at 15:00), while
 *     Worker 2 books 2 Feb Morning: exactly one may succeed because the
 *     periods overlap on 2 Feb Morning.
 *
 * A failure intentionally sets a nonzero exit code. Cleanup runs on failure.
 */
'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { initializeApp, cert, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const BASE_URL = process.env.GREENSHARE_TEST_URL || 'http://localhost:3000';
const ACCOUNT_FILE = path.resolve(process.cwd(), 'firebase-service-account.json');
const EXPECTED_PROJECT = process.env.GREENSHARE_TEST_PROJECT || 'greenshare-community-library';
const RUN_ID = crypto.randomUUID();
const DATES = ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04'];
const DELAY = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function deadline(ms, label) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error(`Timeout: ${label}`)), ms));
}

async function login(page, workerName) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: workerName, exact: true }).click();
  await page.getByRole('button', { name: /^Sign in$/i }).click();
  await page.waitForURL((url) => url.pathname === '/', { timeout: 30000 });
}

async function setUpBooking(page, equipmentId, { date, slot }) {
  const link = `${BASE_URL}/borrow?equipmentId=${encodeURIComponent(equipmentId)}` +
    `&date=${encodeURIComponent(date)}&pickupSlot=${slot}`;
  await page.goto(link, { waitUntil: 'domcontentloaded' });
  await page.locator('#equipment').waitFor({ state: 'visible', timeout: 30000 });
  await page.locator('#equipment').selectOption(equipmentId);
  await page.locator('#date').selectOption(date);
  await page.locator('#pickupSlot').selectOption(slot);
  await page.locator('#rentalDays').selectOption('1');
  await page.locator('#quantity').fill('1');
  await page.getByRole('checkbox').check();

  const submit = page.getByRole('button', { name: 'Confirm Reservation' });
  await submit.waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const button = [...document.querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Confirm Reservation');
    return !!button && !button.disabled;
  }, null, { timeout: 30000 });
  assert.equal(await submit.isEnabled(), true, 'Booking form did not become ready.');
}

async function resultFromUI(page) {
  await page.waitForFunction(() => {
    const success = [...document.querySelectorAll('[role="status"]')]
      .some((node) => node.textContent?.includes('Reservation confirmed!'));
    const error = [...document.querySelectorAll('[role="alert"]')]
      .some((node) => (node.textContent || '').trim().length > 0);
    return success || error;
  }, null, { timeout: 45000 });
  const statuses = await page.locator('[role="status"]').allTextContents();
  const success = statuses.find((text) => text.includes('Reservation confirmed!'));
  if (success) return { success: true, message: success.trim() };
  const errors = await page.locator('[role="alert"]').allTextContents();
  return { success: false, message: errors.join(' ').trim() };
}

async function findTemplate(db) {
  const docs = await db.collection('equipment')
    .where('active', '==', true)
    .where('approvalStatus', '==', 'approved')
    .get();
  for (const doc of docs.docs) {
    const equipment = doc.data();
    if (equipment.ownership !== 'greenshare' || !equipment.currentLocationId) continue;
    const library = await db.collection('libraries').doc(equipment.currentLocationId).get();
    if (library.exists && library.data()?.active === true) return equipment;
  }
  throw new Error('No approved GreenShare-owned item at an active library exists as a test template.');
}

async function cleanupFixture(db, fixtureId) {
  // The fixture ID contains a random UUID; never remove records for any other item.
  const reservations = await db.collection('reservations')
    .where('equipmentId', '==', fixtureId).get();
  const batch = db.batch();
  for (const doc of reservations.docs) batch.delete(doc.ref);
  for (const date of DATES) {
    batch.delete(db.collection('availability').doc(`${fixtureId}_${date}`));
  }
  batch.delete(db.collection('equipment').doc(fixtureId));
  await batch.commit();
  console.log(`CLEANUP: ${fixtureId}; ${reservations.size} reservations + slot counters + equipment removed.`);
}

async function assertCounts(db, fixtureId, expected) {
  for (const date of DATES) {
    const doc = await db.collection('availability').doc(`${fixtureId}_${date}`).get();
    const morning = doc.exists ? doc.data()?.reservedMorning : 0;
    const evening = doc.exists ? doc.data()?.reservedEvening : 0;
    const actual = { morning, evening };
    const want = expected[date] || { morning: 0, evening: 0 };
    assert.deepEqual(actual, want, `${date} occupancy differs`);
    if (doc.exists) {
      assert.equal(doc.data().reservedQuantity, Math.max(morning, evening),
        `${date}: legacy summary must be the max of both slots`);
    }
    console.log(`  ${date}: Morning=${morning} Afternoon=${evening}`);
  }
}

async function scenario(db, browser, template, definition) {
  const fixtureId = `CON002-${definition.code}-${RUN_ID}`;
  const equipmentRef = db.collection('equipment').doc(fixtureId);
  let created = false;
  let context1;
  let context2;
  try {
    await equipmentRef.create({
      ...template,
      id: fixtureId,
      name: `Temporary concurrency test ${definition.code} ${RUN_ID.slice(0, 8)}`,
      brand: 'GreenShare', model: 'CON-002',
      description: 'Temporary equipment created by automated concurrency test.',
      ownership: 'greenshare', active: true, approvalStatus: 'approved',
      totalStock: 1, dailyPricePence: 100,
    });
    created = true;
    console.log(`\n${definition.code}: fixture ready (stock=1).`);

    context1 = await browser.newContext();
    context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();
    await Promise.all([login(page1, 'Worker 1'), login(page2, 'Worker 2')]);
    await Promise.all([
      setUpBooking(page1, fixtureId, definition.first),
      setUpBooking(page2, fixtureId, definition.second),
    ]);

    let intercepted = 0;
    const held = [];
    const barrier = async (route) => {
      const req = route.request();
      const headers = req.headers();
      const pathname = new URL(req.url()).pathname;
      if (req.method() !== 'POST' || !headers['next-action'] || pathname !== '/borrow') {
        await route.continue();
        return;
      }
      held.push(route);
      intercepted += 1;
      console.log(`  Server Action POST ready: ${intercepted}/2`);
      if (intercepted === 2) {
        await Promise.all(held.map((r) => r.continue()));
      }
    };
    await context1.route('**/*', barrier);
    await context2.route('**/*', barrier);

    console.log('  Releasing two simultaneous booking attempts...');
    const clicks = Promise.all([
      page1.getByRole('button', { name: 'Confirm Reservation' }).click(),
      page2.getByRole('button', { name: 'Confirm Reservation' }).click(),
    ]);
    await Promise.race([clicks, deadline(45000, 'booking clicks')]);
    await Promise.race([(async () => {
      while (intercepted < 2) await DELAY(100);
    })(), deadline(45000, 'both booking requests at network barrier')]);

    const results = await Promise.all([resultFromUI(page1), resultFromUI(page2)]);
    results.forEach((result, i) => console.log(`  Worker ${i + 1}: ${result.success ? 'ACCEPTED' : 'REJECTED'} - ${result.message.slice(0, 180)}`));

    const reservationDocs = await db.collection('reservations')
      .where('equipmentId', '==', fixtureId).get();
    const active = reservationDocs.docs.filter((doc) => doc.data().status === 'active');
    assert.equal(results.filter((r) => r.success).length, 1,
      'Exactly one browser request should succeed.');
    assert.equal(results.filter((r) => !r.success).length, 1,
      'Exactly one browser request should be rejected.');
    assert.match(results.find((r) => !r.success).message, /available|insufficient|stock|reserved/i,
      'Rejection must be caused by an inventory conflict, not an unrelated error.');
    assert.equal(active.length, 1, 'Only one active Firestore reservation may exist.');
    assert.equal(active[0].data().quantity, 1, 'Accepted booking quantity must be one.');

    const winner = results[0].success ? definition.first : definition.second;
    assert.equal(active[0].data().rentalStartDate, winner.date);
    assert.equal(active[0].data().pickupSlot, winner.slot);
    assert.ok(Array.isArray(active[0].data().occupiedSlots), 'Booked slots must be persisted.');

    const expected = definition.expectedFor(winner);
    await assertCounts(db, fixtureId, expected);
    console.log(`PASS ${definition.code}: exactly one booking accepted, no slot oversubscription.`);
  } finally {
    await Promise.allSettled([
      context1?.close(), context2?.close(),
    ].filter(Boolean));
    if (created) await cleanupFixture(db, fixtureId);
  }
}

async function main() {
  if (!fs.existsSync(ACCOUNT_FILE)) {
    throw new Error('Missing firebase-service-account.json in the project root.');
  }
  const credentials = JSON.parse(fs.readFileSync(ACCOUNT_FILE, 'utf8'));
  if (credentials.project_id !== EXPECTED_PROJECT) {
    throw new Error(`Project mismatch: expected ${EXPECTED_PROJECT}; no test writes permitted.`);
  }
  const app = initializeApp({ credential: cert(credentials) }, `con002-${RUN_ID}`);
  const db = getFirestore(app);
  let browser;
  try {
    const marker = await db.collection('systemConfig').doc('inventorySlots').get();
    assert.equal(marker.data()?.version, 2, 'Inventory slots v2 migration not active.');
    assert.equal(marker.data()?.status, 'active', 'Inventory slots v2 migration not active.');
    const template = await findTemplate(db);
    browser = await chromium.launch({ headless: true });
    console.log(`CON-002: testing ${EXPECTED_PROJECT} with two independent Workers.`);

    await scenario(db, browser, template, {
      code: 'CON-002A',
      first: { date: '2027-02-02', slot: 'evening' },
      second: { date: '2027-02-02', slot: 'evening' },
      expectedFor: () => ({
        '2027-02-02': { morning: 0, evening: 1 },
        '2027-02-03': { morning: 1, evening: 0 },
      }),
    });
    await scenario(db, browser, template, {
      code: 'CON-002B',
      first: { date: '2027-02-01', slot: 'evening' },
      second: { date: '2027-02-02', slot: 'morning' },
      expectedFor: (winner) => winner.slot === 'evening' ? ({
        '2027-02-01': { morning: 0, evening: 1 },
        '2027-02-02': { morning: 1, evening: 0 },
      }) : ({
        '2027-02-02': { morning: 1, evening: 1 },
        '2027-02-03': { morning: 1, evening: 0 },
      }),
    });
    console.log('\nPASS CON-002: both automated concurrency scenarios passed; fixtures cleaned.');
  } finally {
    if (browser) await browser.close().catch(() => {});
    await deleteApp(app);
  }
}

main().catch((error) => {
  console.error('\nFAIL CON-002:', error?.stack || error);
  process.exitCode = 1;
});
