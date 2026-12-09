/**
 * GreenShare H-004 — integration test against ACTUAL Next.js server actions.
 *
 * Default: read-only preflight.
 * Execute: node test-h004-collection-points.cjs --apply --confirm=H-004
 *
 * IMPORTANT: requires local firebase-service-account.json, npm dependencies,
 * and application files in src/actions and src/lib. Uses a TEST-ONLY stub for
 * getVerifiedUser, so it tests business logic / Firestore, not Firebase Auth.
 * The test creates its own libraries, inventory and transfer log entries and
 * deletes only those records after successful verification.
 */
'use strict';

// Node.js 22+ built-ins: avoid require() imports forbidden by project ESLint.
const fs = process.getBuiltinModule('node:fs');
const path = process.getBuiltinModule('node:path');
const Module = process.getBuiltinModule('node:module');
const crypto = process.getBuiltinModule('node:crypto');
const assert = process.getBuiltinModule('node:assert/strict');
const ROOT = process.cwd();
const FLAGS = process.argv.slice(2);
const APPLY = FLAGS.includes('--apply');
const CONFIRMED = FLAGS.includes('--confirm=H-004');
const RECOVER_ARG = FLAGS.find(f => f.startsWith('--recover='));
const RECOVER = Boolean(RECOVER_ARG);
const RUN_ID = crypto.randomBytes(5).toString('hex');
const MARKER = `H004-AUTOTEST-${RUN_ID}`;
const JOURNAL = path.join(ROOT, `h004-fixtures-${RUN_ID}.json`);
const FIXTURE_ACTOR = `h004-test-${RUN_ID}`;
const collections = ['libraries', 'equipment', 'inventoryTransfers'];
const ids = Object.fromEntries(collections.map(c => [c, []]));
let db;
let fatal = null;
let success = false;
let failures = [];

function fail(msg) { throw new Error(msg); }
function printPass(msg) { console.log(`PASS ${msg}`); }
function saveJournal() {
  fs.writeFileSync(JOURNAL, JSON.stringify({project:'greenshare-community-library',marker:MARKER, actor:FIXTURE_ACTOR, ids}, null, 2));
}
function track(collection, id) { if (!ids[collection].includes(id)) { ids[collection].push(id); saveJournal(); } }
function expectedEquipment(name, loc, stock=2) {
  return {
    name: `${MARKER} ${name}`, description:'Temporary H-004 inventory test — remove after verification',
    brand:MARKER, model:name, category:'power_tools', equipmentType:'tool',
    subcategory:'Cordless drill', powerSource:'battery', condition:'A',
    batteryPlatform:'H004 TEST', batteryIncluded:true, currentLocationId:loc,
    totalStock:stock, dailyPricePence:100,
  };
}
async function actionRejects(action, substring, label) {
  await assert.rejects(action, err => String(err?.message || err).includes(substring), label);
  printPass(label);
}
async function checkRecord(ref, condition, label) {
  const snap = await ref.get();
  assert.ok(snap.exists, `${label}: missing document`);
  assert.ok(condition(snap.data()), `${label}: incorrect data`);
  printPass(label);
}

function installTypeScriptLoader(ts, database) {
  // REQUIRE HOOK: ONLY IN THIS OFFLINE TEST PROCESS. Never install in app.
  const originalRequire = Module.prototype.require;
  const originalTs = Module._extensions['.ts'];
  const originalTsx = Module._extensions['.tsx'];
  const actionRoot = path.join(ROOT, 'src');
  const mockedUser = { uid:FIXTURE_ACTOR, role:'admin' };
  Module.prototype.require = function (request) {
    if (request === '@/lib/firebase-admin') {
      return {adminDb:database, getVerifiedUser:async () => mockedUser};
    }
    if (request.startsWith('@/')) return originalRequire.call(this, path.join(actionRoot, request.slice(2)));
    return originalRequire.call(this, request);
  };
  const transpileTs = function(module, filename) {
    const source = fs.readFileSync(filename, 'utf8');
    const {outputText, diagnostics} = ts.transpileModule(source, {
      fileName:filename, reportDiagnostics:true,
      compilerOptions:{target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS, esModuleInterop:true,
        jsx:ts.JsxEmit.ReactJSX},
    });
    const errs = (diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error);
    if (errs.length) fail(`Could not load ${filename}: ${errs.map(e => ts.flattenDiagnosticMessageText(e.messageText,' ')).join('; ')}`);
    module._compile(outputText,filename);
  };
  Module._extensions['.ts'] = transpileTs;
  Module._extensions['.tsx'] = transpileTs;
  return () => {
    Module.prototype.require = originalRequire;
    if (originalTs) Module._extensions['.ts'] = originalTs; else delete Module._extensions['.ts'];
    if (originalTsx) Module._extensions['.tsx'] = originalTsx; else delete Module._extensions['.tsx'];
  };
}

async function cleanupFixtures(database, entry, journalFile) {
  // Delete only run-created records, verified by marker, creator and references.
  const problems = [];
  for (const collection of ['inventoryTransfers','equipment','libraries']) {
    for (const id of [...entry.ids[collection]].reverse()) {
      try {
        const ref = database.collection(collection).doc(id);
        const snap = await ref.get();
        if (!snap.exists) continue;
        const d = snap.data();
        let isOurs = false;
        if (collection === 'libraries') isOurs = d.createdBy === entry.actor && String(d.name).includes(entry.marker);
        if (collection === 'equipment') isOurs = (d.createdBy === entry.actor) &&
          (String(d.name).includes(entry.marker) || String(d.brand).includes(entry.marker));
        if (collection === 'inventoryTransfers') isOurs = d.actorUid === entry.actor &&
          entry.ids.equipment.includes(d.sourceEquipmentId) && entry.ids.equipment.includes(d.destinationEquipmentId);
        if (!isOurs) { problems.push(`${collection}/${id}: NOT OWNED BY THIS TEST — left untouched`); continue; }
        // Test fixtures must have no reservations or availability documents.
        if (collection === 'equipment') {
          const r = await database.collection('reservations').where('equipmentId','==',id).limit(1).get();
          const a = await database.collection('availability').where('equipmentId','==',id).limit(1).get();
          if (!r.empty || !a.empty) {
            problems.push(`${collection}/${id}: reservation/availability exists — left untouched`); continue;
          }
        }
        if (collection === 'libraries') {
          const linked = await database.collection('equipment').where('currentLocationId','==',id).limit(1).get();
          if (!linked.empty) {problems.push(`${collection}/${id}: equipment remains — left untouched`);continue;}
        }
        await ref.delete();
        console.log(`CLEANUP ${collection}/${id}`);
      } catch (e) { problems.push(`${collection}/${id}: ${e.message}`); }
    }
  }
  if (problems.length) {
    console.error('CLEANUP INCOMPLETE:\n'+problems.map(s=>' - '+s).join('\n'));
    console.error(`Fixture journal retained: ${journalFile}`);
    return false;
  }
  if (fs.existsSync(journalFile)) fs.unlinkSync(journalFile);
  printPass('Fixture cleanup — no test documents left behind');
  return true;
}

async function main() {
  if (FLAGS.some(f => !['--apply','--confirm=H-004','--confirm=H-004-CLEANUP'].includes(f) && !f.startsWith('--recover='))) fail('Unknown argument');
  if (RECOVER && (APPLY || CONFIRMED || !FLAGS.includes('--confirm=H-004-CLEANUP'))) fail('Recovery requires --recover=<journal.json> --confirm=H-004-CLEANUP only');
  if (!RECOVER && APPLY !== CONFIRMED) fail('Write test requires BOTH --apply and --confirm=H-004');
  const paths = [
    'src/actions/admin-libraries.ts','src/actions/admin-equipment.ts',
    'src/actions/transfer-stock.ts','src/lib/slot-inventory-server.ts',
  ];
  console.log(`H-004 ${APPLY?'INTEGRATION TEST (FIRESTORE WRITES)':'PREFLIGHT (READ ONLY)'}`);
  for (const p of paths) {if (!fs.existsSync(path.join(ROOT,p))) fail(`Missing ${p}`); console.log(`OK ${p}`);}
  const keyPath = path.join(ROOT,'firebase-service-account.json');
  if (!fs.existsSync(keyPath)) fail('Missing firebase-service-account.json');
  const key = JSON.parse(fs.readFileSync(keyPath,'utf8'));
  if (key.project_id !== 'greenshare-community-library') fail('Unexpected Firebase project');
  console.log(`Firebase project: ${key.project_id}`);
  if (!APPLY && !RECOVER) { console.log('PREFLIGHT PASS: NO WRITES. To run: node test-h004-collection-points.cjs --apply --confirm=H-004');return; }
  const {initializeApp,cert,getApps} = await import('firebase-admin/app');
  const {getFirestore} = await import('firebase-admin/firestore');
  const ts = await import('typescript');
  const app = getApps()[0] || initializeApp({credential:cert(key),projectId:key.project_id});
  db = getFirestore(app);
  if (RECOVER) {
    const filename = path.resolve(ROOT, RECOVER_ARG.slice('--recover='.length));
    if (path.dirname(filename)!==ROOT || !path.basename(filename).startsWith('h004-fixtures-') || !filename.endsWith('.json')) fail('Recovery journal must be h004-fixtures-*.json in the project root');
    const entry=JSON.parse(fs.readFileSync(filename,'utf8'));
    if (entry.project!==key.project_id || !/^H004-AUTOTEST-[0-9a-f]{10}$/.test(entry.marker) || !/^h004-test-[0-9a-f]{10}$/.test(entry.actor)) fail('Invalid journal content');
    if (!collections.every(c=>Array.isArray(entry.ids?.[c]))) fail('Invalid journal collections');
    const clean=await cleanupFixtures(db,entry,filename);
    if (!clean) process.exitCode=1;
    return;
  }
  const markerSnap = await db.collection('systemConfig').doc('inventorySlots').get();
  if (markerSnap.data()?.status!=='active' || markerSnap.data()?.version!==2) fail('Slot inventory migration must be ACTIVE v2');
  const restoreLoader = installTypeScriptLoader(ts,db);
  const loadAction = Module.createRequire(path.join(ROOT, 'package.json'));
  let lib,eq,transfer;
  try {
    lib = loadAction(path.join(ROOT,'src/actions/admin-libraries.ts'));
    eq = loadAction(path.join(ROOT,'src/actions/admin-equipment.ts'));
    transfer = loadAction(path.join(ROOT,'src/actions/transfer-stock.ts'));
  } finally {restoreLoader();}
  const TOKEN='h004-test-only-authorization-stub';
  saveJournal();
  async function addPoint(label) {
    const x=await lib.createAdminLibrary(TOKEN, {
      name:`${MARKER} ${label}`, city:'Leeds',address:'100 Test Street',
      postcode:'LS1 1AA',latitude:53.8012,longitude:-1.5486,
    });
    track('libraries',x.id);
    return x.id;
  }
  async function addEquipment(pointId,label,stock=2) {
    const x=await eq.createAdminEquipment(TOKEN,expectedEquipment(label,pointId,stock));
    track('equipment',x.id);
    return x.id;
  }
  async function moveAll(equipmentId, destination, qty) {
    const x=await transfer.transferAdminStock(TOKEN,{equipmentId,destinationLocationId:destination,quantity:qty});
    // Track both sides promptly; destination record and log share this transaction.
    track('equipment',x.destinationEquipmentId);
    track('inventoryTransfers',x.transferId);
    return x;
  }
  try {
    // All target points are TEST-ONLY; avoid modifying real stock in any live library.
    const target=await addPoint('DESTINATION');
    const first=await addPoint('CASE-1-SOURCE');
    printPass('CASE 1 — source and destination created');
    const e1=await addEquipment(first,'DRILL-A',2);
    const e2=await addEquipment(first,'DRILL-B',3);
    const e3=await addEquipment(first,'DRILL-C',1);
    await actionRejects(lib.archiveAdminLibrary(TOKEN,first),'equipment','CASE 1 — cannot archive with active inventory');
    for (const [eid,qty] of [[e1,2],[e2,3],[e3,1]]) {
      const moved=await moveAll(eid,target,qty);
      assert.equal(moved.remainingQuantity,0);
      assert.equal(moved.sourceArchived,true);
      await checkRecord(db.collection('equipment').doc(eid),d=>d.active===false && d.totalStock===0,`CASE 1 source ${eid} archived`);
      await checkRecord(db.collection('equipment').doc(moved.destinationEquipmentId),d=>d.active===true && d.totalStock===qty && d.currentLocationId===target,`CASE 1 destination ${eid} stocked`);
    }
    await lib.archiveAdminLibrary(TOKEN,first);
    await checkRecord(db.collection('libraries').doc(first),d=>d.active===false,'CASE 1 — empty source point archived despite historical equipment');

    const second=await addPoint('CASE-2-SOURCE');
    const archived=await addEquipment(second,'DAMAGED-DRILL',1);
    const remain1=await addEquipment(second,'TRANSFER-DRILL',3);
    const remain2=await addEquipment(second,'TRANSFER-SAW',2);
    await eq.archiveAdminEquipment(TOKEN,archived);
    await checkRecord(db.collection('equipment').doc(archived),d=>d.active===false,'CASE 2 — damaged item archived');
    await actionRejects(lib.archiveAdminLibrary(TOKEN,second),'equipment','CASE 2 — active inventory still blocks point archival');
    await moveAll(remain1,target,3);
    await moveAll(remain2,target,2);
    await lib.archiveAdminLibrary(TOKEN,second);
    await checkRecord(db.collection('libraries').doc(second),d=>d.active===false,'CASE 2 — source point archived with historical damaged and transferred stock');
    const old = await db.collection('equipment').where('currentLocationId','==',second).get();
    assert.equal(old.docs.length,3);
    assert.ok(old.docs.every(d=>d.data().active===false));
    printPass('CASE 2 — historical equipment documents retained');

    // A populated test destination must NOT be archivable.
    await actionRejects(lib.archiveAdminLibrary(TOKEN,target),'equipment','GUARD — destination with stock cannot be archived');
    success=true;
    console.log('H-004 INTEGRATION TEST PASS: CASE 1, CASE 2, populated-location guard.');
  } catch(e) { fatal=e; console.error('H-004 TEST FAILED:',e.stack||e.message); }
  finally {
    const entry={marker:MARKER,actor:FIXTURE_ACTOR,ids};
    const clean=await cleanupFixtures(db,entry,JOURNAL);
    if (!clean) failures.push('TEST DATA REMAIN IN FIRESTORE — SEE JOURNAL');
  }
  if (fatal || failures.length || !success) process.exitCode=1;
}
main().catch(e=>{console.error('H-004 ERROR:',e.stack||e.message);process.exitCode=1;});
