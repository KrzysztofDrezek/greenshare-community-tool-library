/* eslint-disable @typescript-eslint/no-require-imports */
/*
 * GREENSHARE — SLOT-001 (read-only migration readiness audit)
 * Run: node tests/check-migration-readiness.cjs
 *
 * Inspects active booking occupancy and current DAILY availability counters.
 * Does not create, edit, delete, or migrate any Firestore data.
 * Does not print identities, service-account values, or booking IDs.
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { initializeApp, cert, deleteApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

const CREDENTIAL_FILE = path.join(process.cwd(), "firebase-service-account.json");
const RENTAL_DATES = ["2027-02-01", "2027-02-02", "2027-02-03"];
const ALL_DATES = [...RENTAL_DATES, "2027-02-04"];
const SUPPORTED_SLOTS = new Set(["morning", "evening"]);

function addDays(date, increment) {
  const value = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(value.getTime())) throw Error("Invalid date.");
  value.setUTCDate(value.getUTCDate() + increment);
  return value.toISOString().slice(0, 10);
}
function occupiedSlots(start, days, pickupSlot) {
  if (!RENTAL_DATES.includes(start) || !Number.isSafeInteger(days) || days < 1 || days > 3 || !SUPPORTED_SLOTS.has(pickupSlot)) {
    throw Error("Unsupported reservation period or pickup slot.");
  }
  const end = addDays(start, days - 1);
  if (end > "2027-02-03") throw Error("Rental ends beyond the permitted dates.");
  const result = [];
  const returnDate = addDays(end, 1);
  for (let date = start; date <= returnDate; date = addDays(date, 1)) {
    if (date === returnDate) {
      result.push(`${date}_morning`);
    } else {
      if (date !== start || pickupSlot === "morning") result.push(`${date}_morning`);
      result.push(`${date}_evening`);
    }
  }
  return result;
}
function sumInto(map, key, number) {
  map.set(key, (map.get(key) ?? 0) + number);
}

async function main() {
  if (!fs.existsSync(CREDENTIAL_FILE)) {
    throw Error("firebase-service-account.json is missing from the GreenShare project root.");
  }
  const credentials = JSON.parse(fs.readFileSync(CREDENTIAL_FILE, "utf8"));
  const app = initializeApp({ credential: cert(credentials) }, `greenshare-slot-readonly-${process.pid}`);
  try {
    const db = getFirestore(app);
    const [reservations, equipment, dailyAvailability, slotAvailability] = await Promise.all([
      db.collection("reservations").get(),
      db.collection("equipment").get(),
      db.collection("availability").get(),
      db.collection("availabilitySlots").limit(1).get(),
    ]);
    const errors = [];
    const warnings = [];
    const totals = new Map();
    const expectedDaily = new Map();
    const expectedSlots = new Map();
    const slotOwners = new Map();
    const actualDaily = new Map();
    const activeByEquipment = new Map();

    for (const doc of equipment.docs) {
      const { totalStock } = doc.data();
      if (Number.isSafeInteger(totalStock) && totalStock >= 0) totals.set(doc.id, totalStock);
    }
    let activeCount = 0;
    let oldCount = 0;
    let newCount = 0;
    for (const doc of reservations.docs) {
      const entry = doc.data();
      if (entry.status !== "active") continue;
      activeCount += 1;
      const id = entry.equipmentId;
      const qty = entry.quantity;
      const pickupSlot = entry.pickupSlot ?? "morning"; // existing legacy bookings start in morning
      if (!entry.pickupSlot) oldCount += 1;
      else newCount += 1;
      if (typeof id !== "string" || !totals.has(id) || !Number.isSafeInteger(qty) || qty < 1 || qty > 50) {
        errors.push("Active reservation has missing equipment or invalid quantity.");
        continue;
      }
      try {
        const dates = occupiedSlots(entry.rentalStartDate, entry.rentalDays, pickupSlot);
        for (const slotId of dates) {
          const slotCounterId = `${id}_${slotId}`;
          sumInto(expectedSlots, slotCounterId, qty);
          slotOwners.set(slotCounterId, id);
        }
        for (const date of new Set(dates.map((value) => value.slice(0, 10)))) {
          sumInto(expectedDaily, `${id}_${date}`, qty);
        }
        sumInto(activeByEquipment, id, 1);
      } catch {
        errors.push("Active reservation has an invalid period or pickup slot.");
      }
    }
    for (const doc of dailyAvailability.docs) {
      const data = doc.data();
      if (!ALL_DATES.includes(data.date) || typeof data.equipmentId !== "string") continue;
      const key = `${data.equipmentId}_${data.date}`;
      const quantity = data.reservedQuantity;
      if (!Number.isSafeInteger(quantity) || quantity < 0) errors.push("Daily availability has an invalid count.");
      else actualDaily.set(key, quantity);
    }
    for (const [key, expected] of expectedDaily.entries()) {
      if ((actualDaily.get(key) ?? 0) !== expected) {
        errors.push("Legacy daily counters do not match active reservations.");
        break;
      }
    }
    for (const [key, actual] of actualDaily.entries()) {
      if (actual !== (expectedDaily.get(key) ?? 0)) {
        errors.push("Legacy daily counters contain unmatched reservations.");
        break;
      }
    }
    for (const [key, quantity] of expectedSlots.entries()) {
      const stock = totals.get(slotOwners.get(key));
      if (stock !== undefined && quantity > stock) {
        errors.push("Active slot occupancy already exceeds inventory capacity.");
      }
    }
    if (!slotAvailability.empty) warnings.push("availabilitySlots already contains documents. Review prior migration before running any writer.");
    if (newCount) warnings.push("Active bookings already contain pickupSlot. Confirm whether slot-based writes are in use.");
    if (!activeCount) warnings.push("No active reservations. Migration of existing active bookings may not be necessary.");
    console.log("SLOT-001 — READ-ONLY MIGRATION AUDIT");
    console.log(`Active reservations: ${activeCount}`);
    console.log(`Legacy reservations without pickupSlot: ${oldCount}`);
    console.log(`Reservations with pickupSlot: ${newCount}`);
    console.log(`Equipment referenced by active reservations: ${activeByEquipment.size}`);
    console.log(`Expected occupied slot counters: ${expectedSlots.size}`);
    console.log(`Existing daily availability docs in assessment window: ${actualDaily.size}`);
    console.log(`Discrepancies: ${errors.length}`);
    for (const item of [...new Set(errors)].slice(0, 8)) console.log(`ERROR: ${item}`);
    for (const item of warnings) console.log(`NOTE: ${item}`);
    if (errors.length) {
      console.log("FAIL SLOT-001: stop; reconcile data before migration.");
      process.exitCode = 1;
    } else {
      console.log("PASS SLOT-001: daily data consistent. No migration was executed.");
    }
  } finally {
    await deleteApp(app);
  }
}
main().catch((cause) => {
  console.error("SLOT-001 failed:", cause instanceof Error ? cause.message : "Unknown error");
  process.exitCode = 1;
});
