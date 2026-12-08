"use server";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb, getVerifiedUser } from "@/lib/firebase-admin";
import { calculateSlotPeriod, type PickupSlot } from "@/lib/availability-slots";
import { assertSlotSchema, changeSlotCounts, inventoryDates,
  londonToday, readSlotCounts, requireActiveReservation, requireCount,
  requireSafeId, writeSlotCounts, type SlotChange } from "@/lib/slot-inventory-server";

export interface WorkerReservationEditInput {
  reservationId: string;
  rentalStartDate: string;
  rentalDays: number;
  quantity: number;
  pickupSlot?: PickupSlot;
}
export interface WorkerReservationEditResult {
  success: true;
  reservationId: string;
  status: "active";
}

export async function workerEditReservation(
  idToken: string, input: WorkerReservationEditInput,
): Promise<WorkerReservationEditResult> {
  const user = await getVerifiedUser(idToken);
  if (user.role !== "worker") throw new Error("Worker access required.");
  if (!input || typeof input !== "object") throw new Error("Edit details are required.");
  const reservationId = requireSafeId(input.reservationId, "reservation ID");
  const quantity = requireCount(input.quantity, "Quantity");
  const days = requireCount(input.rentalDays, "Rental duration", 3);
  // Validate the requested period before starting the transaction.
  // The slot defaults to the existing booking when not explicitly changed.
  const reservationRef = adminDb.collection("reservations").doc(reservationId);
  await adminDb.runTransaction(async tx => {
    const snap = await tx.get(reservationRef);
    const data = snap.data();
    if (!snap.exists || !data) throw new Error("Reservation not found.");
    if (data.workerId !== user.uid) throw new Error("You can only edit your own reservations.");
    const old = requireActiveReservation(data);
    if (old.period.rentalStartDate <= londonToday())
      throw new Error("Only future reservations can be edited.");
    const pickupSlot = input.pickupSlot ?? old.period.pickupSlot;
    const next = calculateSlotPeriod(input.rentalStartDate, days, pickupSlot);
    if (next.rentalStartDate <= londonToday())
      throw new Error("A reservation cannot be moved to today or into the past.");
    const changes: SlotChange[] = [
      {period: old.period, quantity: old.quantity, sign: -1},
      {period: next, quantity, sign: 1},
    ];
    const dates = inventoryDates(changes);
    await assertSlotSchema(tx);
    const equipmentRef = adminDb.collection("equipment").doc(old.equipmentId);
    const [equipmentSnap, rows] = await Promise.all([
      tx.get(equipmentRef), readSlotCounts(tx, old.equipmentId, dates),
    ]);
    const equipment = equipmentSnap.data();
    if (!equipmentSnap.exists || !equipment || equipment.active !== true ||
      equipment.approvalStatus !== "approved")
      throw new Error("Equipment is not available for changes.");
    const stock = equipment.totalStock;
    const rate = data.dailyPricePence;
    if (!Number.isSafeInteger(stock) || stock < 1 ||
        !Number.isSafeInteger(rate) || rate < 0)
      throw new Error("Invalid equipment stock or reservation price.");
    const total = rate * quantity * days;
    if (!Number.isSafeInteger(total)) throw new Error("Rental price overflow.");
    writeSlotCounts(tx, old.equipmentId, changeSlotCounts(rows, stock, changes));
    tx.update(reservationRef, {
      date: next.rentalStartDate, rentalStartDate: next.rentalStartDate,
      rentalEndDate: next.rentalEndDate, rentalDays: days, quantity,
      pickupSlot, pickupFrom: next.pickupFrom,
      occupiedDates: next.occupiedDates, occupiedSlots: next.occupiedSlots,
      returnDeadline: next.returnDeadline, totalPricePence: total,
      lastEditedBy: user.uid, updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return {success: true, reservationId, status: "active"};
}
