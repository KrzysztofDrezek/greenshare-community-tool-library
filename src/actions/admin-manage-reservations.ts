"use server";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb, getVerifiedUser } from "@/lib/firebase-admin";
import { calculateSlotPeriod, type PickupSlot } from "@/lib/availability-slots";
import { assertSlotSchema, changeSlotCounts, inventoryDates,
  londonToday, readSlotCounts, requireActiveReservation, requireCount,
  requireSafeId, writeSlotCounts, type SlotChange } from "@/lib/slot-inventory-server";

export interface AdminReservationEditInput {
  reservationId: string;
  rentalStartDate: string;
  rentalDays: number;
  quantity: number;
  pickupSlot?: PickupSlot;
}
export interface AdminReservationChangeResult {
  success: true;
  reservationId: string;
  status: "active" | "cancelled";
}

async function requireAdministrator(idToken: string): Promise<string> {
  const user = await getVerifiedUser(idToken);
  if (user.role !== "admin") throw new Error("Administrator access required.");
  return user.uid;
}

export async function adminEditReservation(
  idToken: string, input: AdminReservationEditInput,
): Promise<AdminReservationChangeResult> {
  const adminUid = await requireAdministrator(idToken);
  if (!input || typeof input !== "object") throw new Error("Edit details are required.");
  const reservationId = requireSafeId(input.reservationId, "reservation ID");
  const quantity = requireCount(input.quantity, "Quantity");
  const days = requireCount(input.rentalDays, "Rental duration", 3);
  if (input.rentalStartDate <= londonToday())
    throw new Error("A reservation cannot be moved to today or into the past.");
  const reservationRef = adminDb.collection("reservations").doc(reservationId);

  await adminDb.runTransaction(async tx => {
    const snap = await tx.get(reservationRef);
    const data = snap.data();
    if (!snap.exists || !data) throw new Error("Reservation not found.");
    const old = requireActiveReservation(data);
    if (old.period.rentalStartDate <= londonToday())
      throw new Error("Only future reservations can be edited.");
    const pickupSlot = input.pickupSlot ?? old.period.pickupSlot;
    const next = calculateSlotPeriod(input.rentalStartDate, days, pickupSlot);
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
        !Number.isSafeInteger(rate) || rate < 0) throw new Error("Invalid stock or rental price.");
    const total = rate * days * quantity;
    if (!Number.isSafeInteger(total)) throw new Error("Rental price overflow.");
    writeSlotCounts(tx, old.equipmentId, changeSlotCounts(rows, stock, changes));
    const changesDescription: string[] = [];
    if (data.rentalStartDate !== input.rentalStartDate)
      changesDescription.push(`Start date: ${data.rentalStartDate} → ${input.rentalStartDate}`);
    if (data.rentalDays !== days)
      changesDescription.push(`Rental days: ${data.rentalDays} → ${days}`);
    if (old.quantity !== quantity)
      changesDescription.push(`Quantity: ${old.quantity} → ${quantity}`);
    if (old.period.pickupSlot !== pickupSlot)
      changesDescription.push(`Pickup: ${old.period.pickupSlot} → ${pickupSlot}`);
    if (changesDescription.length > 0) {
      const workerId = requireSafeId(data.workerId, "worker ID");
      const notificationRef = adminDb.collection("users").doc(workerId)
        .collection("notifications").doc();
      tx.create(notificationRef, {
        type: "reservation_changed", reservationId,
        equipmentName: typeof data.equipmentName === "string" ? data.equipmentName : "Equipment",
        changes: changesDescription,
        message: "An administrator changed your reservation.",
        createdAt: FieldValue.serverTimestamp(), readAt: null, actorUid: adminUid,
      });
    }
    tx.update(reservationRef, {
      date: next.rentalStartDate, rentalStartDate: next.rentalStartDate,
      rentalEndDate: next.rentalEndDate, rentalDays: days, quantity,
      pickupSlot, pickupFrom: next.pickupFrom,
      occupiedDates: next.occupiedDates, occupiedSlots: next.occupiedSlots,
      returnDeadline: next.returnDeadline, totalPricePence: total,
      lastEditedBy: adminUid, updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return {success: true, reservationId, status: "active"};
}

export async function adminCancelReservation(
  idToken: string, reservationIdInput: string,
): Promise<AdminReservationChangeResult> {
  const adminUid = await requireAdministrator(idToken);
  const reservationId = requireSafeId(reservationIdInput, "reservation ID");
  const reservationRef = adminDb.collection("reservations").doc(reservationId);
  await adminDb.runTransaction(async tx => {
    const snap = await tx.get(reservationRef);
    const data = snap.data();
    if (!snap.exists || !data) throw new Error("Reservation not found.");
    const old = requireActiveReservation(data);
    if (old.period.rentalStartDate <= londonToday())
      throw new Error("Only future reservations can be cancelled.");
    const changes: SlotChange[] = [{period: old.period, quantity: old.quantity, sign: -1}];
    const dates = inventoryDates(changes);
    await assertSlotSchema(tx);
    const [equipmentSnap, rows] = await Promise.all([
      tx.get(adminDb.collection("equipment").doc(old.equipmentId)),
      readSlotCounts(tx, old.equipmentId, dates),
    ]);
    const stock = equipmentSnap.data()?.totalStock;
    writeSlotCounts(tx, old.equipmentId, changeSlotCounts(rows, stock, changes));
    const workerId = requireSafeId(data.workerId, "worker ID");
    const notificationRef = adminDb.collection("users").doc(workerId)
      .collection("notifications").doc();
    tx.create(notificationRef, {
      type: "reservation_cancelled", reservationId,
      equipmentName: typeof data.equipmentName === "string" ? data.equipmentName : "Equipment",
      changes: [], message: "An administrator cancelled your reservation.",
      createdAt: FieldValue.serverTimestamp(), readAt: null, actorUid: adminUid,
    });
    tx.update(reservationRef, {
      status: "cancelled", cancelledAt: FieldValue.serverTimestamp(),
      cancelledBy: adminUid, updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return {success: true, reservationId, status: "cancelled"};
}
