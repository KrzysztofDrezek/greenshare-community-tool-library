import type { Transaction } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import {
  calculateSlotPeriod,
  type PickupSlot,
  type RentalSlotPeriod,
} from "@/lib/availability-slots";

// GreenShare v2: daily availability documents carry two independent occupancy
// counters. reservedQuantity is maintained as max(morning, evening) for legacy
// inventory views, NOT as a sum.
// All reservation create/edit/cancel actions must use this module after migration.
export type SlotChange = { period: RentalSlotPeriod; quantity: number; sign: 1 | -1 };
export type SlotRecord = { date: string; morning: number; evening: number };

export function requireSafeId(value: unknown, label = "ID"): string {
  if (typeof value !== "string" || value.trim().length === 0 ||
      value.length > 150 || value.includes("/")) throw new Error(`Invalid ${label}.`);
  return value.trim();
}

export function requireCount(value: unknown, label: string, max = 50): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > max)
    throw new Error(`${label} must be a whole number between 1 and ${max}.`);
  return value;
}

export function requireActiveReservation(data: Record<string, unknown>): {
  equipmentId: string; quantity: number; period: RentalSlotPeriod;
} {
  if (data.status !== "active" || data.returnStatus !== "not_collected")
    throw new Error("Only active, not-yet-collected reservations can be changed.");
  const equipmentId = requireSafeId(data.equipmentId, "equipment ID");
  const quantity = requireCount(data.quantity, "Existing quantity");
  const pickupSlot = data.pickupSlot === undefined ? "morning" : data.pickupSlot;
  if (pickupSlot !== "morning" && pickupSlot !== "evening")
    throw new Error("Invalid existing pickup slot.");
  const period = calculateSlotPeriod(String(data.rentalStartDate),
    requireCount(data.rentalDays, "Existing rental duration", 3), pickupSlot);
  const occupiedDates = data.occupiedDates;
  if (!Array.isArray(occupiedDates) ||
      occupiedDates.length !== period.occupiedDates.length ||
      period.occupiedDates.some((date, index) => occupiedDates[index] !== date))
    throw new Error("Reservation occupied dates are inconsistent.");
  if (data.pickupSlot !== undefined &&
      (!Array.isArray(data.occupiedSlots) || data.occupiedSlots.length !== period.occupiedSlots.length ||
        period.occupiedSlots.some((slot, index) => {
          const actual = data.occupiedSlots as unknown[];
          const entry = actual[index];
          return typeof entry !== "object" || entry === null ||
            (entry as {date?:unknown}).date !== slot.date ||
            (entry as {slot?:unknown}).slot !== slot.slot;
        }))) throw new Error("Reservation slot records are inconsistent.");
  return { equipmentId, quantity, period };
}

export function londonToday(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function inventoryDates(changes: readonly SlotChange[]): string[] {
  return [...new Set(changes.flatMap(change =>
    change.period.occupiedSlots.map(item => item.date)))].sort();
}

// All reads before writes. Missing documents are valid only for dates with
// no previously booked units; the migration gate rejects partial deployments.
export async function readSlotCounts(
  tx: Transaction, equipmentId: string, dates: readonly string[],
): Promise<SlotRecord[]> {
  const refs = dates.map(date => adminDb.collection("availability").doc(`${equipmentId}_${date}`));
  const snaps = await Promise.all(refs.map(ref => tx.get(ref)));
  return snaps.map((snap, index) => {
    const date = dates[index];
    const data = snap.data();
    if (!snap.exists) return { date, morning: 0, evening: 0 };
    if (!data || data.equipmentId !== equipmentId || data.date !== date)
      throw new Error(`Inconsistent availability document for ${date}.`);
    if (!Number.isSafeInteger(data.reservedMorning) || data.reservedMorning < 0 ||
        !Number.isSafeInteger(data.reservedEvening) || data.reservedEvening < 0)
      throw new Error(`Inventory slot migration not completed for ${date}.`);
    return {date, morning: data.reservedMorning, evening: data.reservedEvening};
  });
}

export function changeSlotCounts(
  initial: readonly SlotRecord[], stock: number, changes: readonly SlotChange[],
): SlotRecord[] {
  if (!Number.isSafeInteger(stock) || stock < 1) throw new Error("Invalid equipment stock.");
  const result = initial.map(row => ({...row}));
  const rows = new Map(result.map(row => [row.date, row]));
  // Apply releases before allocations so editing a reservation can reuse its capacity.
  for (const sign of [-1, 1] as const) {
    for (const change of changes) {
      if (change.sign !== sign) continue;
      requireCount(change.quantity, "Reservation quantity");
      for (const {date, slot} of change.period.occupiedSlots) {
        const row = rows.get(date);
        if (!row) throw new Error(`Missing occupied slot date ${date}.`);
        const key: PickupSlot = slot;
        row[key] += sign * change.quantity;
        if (!Number.isSafeInteger(row[key]) || row[key] < 0 || row[key] > stock) {
          if (row[key] > stock) throw new Error(
            `Only ${Math.max(0, stock - (row[key] - change.quantity))} unit(s) are available on ${date} (${key}).`
          );
          throw new Error(`Inconsistent inventory count on ${date} (${key}).`);
        }
      }
    }
  }
  return result;
}

export function writeSlotCounts(
  tx: Transaction, equipmentId: string, updated: readonly SlotRecord[],
): void {
  for (const row of updated) {
    const ref = adminDb.collection("availability").doc(`${equipmentId}_${row.date}`);
    tx.set(ref, {
      id: ref.id, equipmentId, date: row.date,
      reservedMorning: row.morning, reservedEvening: row.evening,
      reservedQuantity: Math.max(row.morning, row.evening),
    });
  }
}

export async function assertSlotSchema(tx: Transaction): Promise<void> {
  const marker = await tx.get(adminDb.collection("systemConfig").doc("inventorySlots"));
  if (marker.data()?.version !== 2 || marker.data()?.status !== "active")
    throw new Error("Slot-based inventory is not activated. Finish the inventory migration first.");
}
