/*
 * GreenShare CON-001 â€” automated real-world simultaneous booking test.
 *
 * Run from project root with `npm run dev` running:
 *   npm install -D playwright
 *   npx playwright install chromium
 *   node tests/concurrent-reservations.cjs
 *
 * Uses the EXISTING GreenShare demo account picker (Worker 1, Worker 2),
 * two independent browser contexts, and a request barrier to release
 * both reservation Server Action POST requests at nearly the same time.
 *
 * Uses Firebase Admin SDK only to create and then clean up a uniquely
 * named, stock=1 demo item, and to verify the persisted outcome.
 * Never tests using existing stock. Never alters other equipment.
 * The service-account key is read locally, never printed or sent to a browser.
 */

/*
eslint-disable @typescript-eslint/no-require-imports
*/

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { initializeApp, cert, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const BASE_URL = process.env.GREENSHARE_TEST_URL || 'http://localhost:3000';
const START_DATE = '2027-02-02';
const RETURN_DATE = '2027-02-03'; // stock is also blocked on return date
const ACCOUNT_FILE = path.join(process.cwd(), 'firebase-service-account.json');
const TEST_ID = `CON-001-${crypto.randomUUID()}`;
const TEST_NAME = `Concurrency Test Tool ${TEST_ID.slice(-8)}`;

function timeout(ms, label) {
  return new Promise((_, reject) =>
    setTimeout(() => reject(new Error(`Timed out: ${label}`)), ms)
  );
}

async function signIn(page, demoButton) {
  await page.goto(`${BASE_URL}/login`);
  await page.getByRole('button', { name: demoButton, exact: true }).click();
  await page.getByRole('button', { name: /^Sign in$/i }).click();
  await page.waitForURL((url) => url.pathname === '/', { timeout: 30000 });
}

async function prepareBooking(page) {
  await page.goto(`${BASE_URL}/borrow?equipmentId=${encodeURIComponent(TEST_ID)}`);
  await page.locator('#equipment').waitFor({ state: 'visible' });
  await page.locator('#equipment').selectOption(TEST_ID);
  await page.locator('#date').selectOption(START_DATE);
  await page.locator('#rentalDays').selectOption('1');
  await page.locator('#quantity').fill('1');
  await page.getByRole('checkbox').check();
  assert.equal(await page.getByRole('button', { name: 'Confirm Reservation' }).isEnabled(), true);
}

async function getBookingMessage(page) {
  await page.waitForFunction(() => {
    const success = document.querySelector('[role="status"]')?.textContent || '';
    const error = document.querySelector('[role="alert"]')?.textContent || '';
    return success.includes('Reservation confirmed!') || error.trim().length > 0;
  }, null, { timeout: 30000 });
  const success = (await page.locator('[role="status"]').allTextContents())
    .find((text) => text.includes('Reservation confirmed!'));
  if (success) return { success: true, message: success.trim() };
  const errors = await page.locator('[role="alert"]').allTextContents();
  return { success: false, message: errors.join(' ').trim() };
}

async function main() {
  if (!fs.existsSync(ACCOUNT_FILE)) {
    throw new Error('firebase-service-account.json was not found in the project root.');
  }

  const credentials = JSON.parse(fs.readFileSync(ACCOUNT_FILE, 'utf8'));
  const adminApp = initializeApp({ credential: cert(credentials) }, `concurrency-${TEST_ID}`);
  const db = getFirestore(adminApp);
  const equipmentRef = db.collection('equipment').doc(TEST_ID);
  const availabilityRefs = [START_DATE, RETURN_DATE].map((date) =>
    db.collection('availability').doc(`${TEST_ID}_${date}`)
  );
  let browser;
  let testCreated = false;
  let passed = false;
  try {
    console.log('CON-001: locating one approved GreenShare-owned item as a test template...');
    const equipmentDocs = await db.collection('equipment')
      .where('active', '==', true)
      .where('approvalStatus', '==', 'approved').get();

    let template;
    for (const doc of equipmentDocs.docs) {
      const value = doc.data();
      if (value.ownership !== 'greenshare' || !value.currentLocationId) continue;
      const library = await db.collection('libraries').doc(value.currentLocationId).get();
      if (library.exists && library.data()?.active === true) {
        template = value;
        break;
      }
    }
    assert.ok(template, 'No eligible GreenShare-owned equipment at an active library.');

    const testEquipment = {
      ...template,
      id: TEST_ID,
      name: TEST_NAME,
      brand: 'GreenShare',
      model: 'CON-001',
      description: 'Temporary item used only by automated concurrent booking test.',
      ownership: 'greenshare',
      active: true,
      approvalStatus: 'approved',
      totalStock: 1,
      dailyPricePence: 100,
    };

    await equipmentRef.create(testEquipment);
    testCreated = true;
    console.log(`Temporary item created: ${TEST_NAME} (stock = 1)`);

    browser = await chromium.launch({ headless: true });
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    console.log('Signing in two independent Workers...');
    await Promise.all([signIn(page1, 'Worker 1'), signIn(page2, 'Worker 2')]);
    await Promise.all([prepareBooking(page1), prepareBooking(page2)]);

    // Barrier: both requests must reach the network before either reaches Next.js.
    let arrived = 0;
    const waitingRoutes = [];
    const actionUrls = [];
    const intercept = async (route) => {
      const request = route.request();
      const headers = request.headers();
      const pathname = new URL(request.url()).pathname;
      if (request.method() !== 'POST' || !headers['next-action'] || pathname !== '/borrow') {
        await route.continue();
        return;
      }
      arrived += 1;
      actionUrls.push(pathname);
      waitingRoutes.push(route);
      console.log(`Reservation POST intercepted: ${arrived}/2`);
      if (arrived === 2) {
        // Call continue for both before awaiting their completion.
        await Promise.all(waitingRoutes.map((r) => r.continue()));
      }
      // First route remains pending until the second arrives.
    };

    await context1.route('**/*', intercept);
    await context2.route('**/*', intercept);
    console.log('Submitting both reservations through a two-request network barrier...');

    const clicks = Promise.all([
      page1.getByRole('button', { name: 'Confirm Reservation' }).click(),
      page2.getByRole('button', { name: 'Confirm Reservation' }).click(),
    ]);

    await Promise.race([clicks, timeout(30000, 'both click actions')]);
    await Promise.race([
      (async () => {
        while (arrived < 2) await new Promise((r) => setTimeout(r, 100));
      })(),
      timeout(30000, 'both Server Action POST requests'),
    ]);

    const [result1, result2] = await Promise.all([
      getBookingMessage(page1), getBookingMessage(page2),
    ]);
    console.log('Worker 1:', result1);
    console.log('Worker 2:', result2);

    const reservationDocs = await db.collection('reservations')
      .where('equipmentId', '==', TEST_ID).get();
    const active = reservationDocs.docs.filter((doc) => doc.data().status === 'active');
    const availability = await Promise.all(availabilityRefs.map((ref) => ref.get()));
    const reserved = availability.map((snap) => snap.data()?.reservedQuantity ?? 0);

    console.log(`Firestore: ${active.length} active reservation(s); reserved on 2/3 Feb: ${reserved.join('/')}`);
    assert.equal(result1.success !== result2.success, true,
      'Expected exactly one successful and one rejected browser booking.');
    assert.equal(active.length, 1,
      'Expected exactly one active Firestore reservation.');
    assert.deepEqual(reserved, [1, 1],
      'Expected exactly one unit reserved on start and return dates.');
    passed = true;
    console.log('PASS CON-001: simultaneous booking cannot oversubscribe the last item.');
  } finally {
    if (browser) await browser.close().catch(() => {});

    if (testCreated) {
      // Remove ONLY records associated with the unique test item ID.
      const ownReservations = await db.collection('reservations')
        .where('equipmentId', '==', TEST_ID).get();
      const batch = db.batch();
      ownReservations.docs.forEach((doc) => batch.delete(doc.ref));
      availabilityRefs.forEach((ref) => batch.delete(ref));
      batch.delete(equipmentRef);
      await batch.commit();
      console.log(`Cleaned up ${ownReservations.size} test reservation(s), test availability and test equipment.`);
    }
    await deleteApp(adminApp);
  }
  if (!passed) process.exitCode = 1;
}

main().catch((error) => {
  console.error('CON-001 FAILED:', error?.message ?? error);
  process.exitCode = 1;
});
