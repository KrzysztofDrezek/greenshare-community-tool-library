"use server";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb, getVerifiedUser } from "@/lib/firebase-admin";
import { assertSlotSchema, changeSlotCounts, inventoryDates,
  londonToday, readSlotCounts, requireActiveReservation, requireSafeId,
  writeSlotCounts, type SlotChange } from "@/lib/slot-inventory-server";

export interface CancelReservationResult {
  success: true;
  reservationId: string;
  status: "cancelled";
  releasedDates: string[];
}

export async function cancelReservation(
  idToken: string,
  reservationIdInput: string,
): Promise<CancelReservationResult> {
  const user = await getVerifiedUser(idToken);
  if (user.role !== "worker" && user.role !== "admin")
    throw new Error("Your account cannot cancel reservations.");
  const reservationId = requireSafeId(reservationIdInput, "reservation ID");
  const ref = adminDb.collection("reservations").doc(reservationId);
  const releasedDates = await adminDb.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error("Reservation not found.");
    const reservation = snap.data();
    if (!reservation) throw new Error("Reservation data is unavailable.");
    if (reservation.workerId !== user.uid)
      throw new Error("You can only cancel your own reservations.");
    const previous = requireActiveReservation(reservation);
    if (previous.period.rentalStartDate <= londonToday())
      throw new Error("Online cancellation is available only before the rental starts.");
    await assertSlotSchema(tx);
    const changes: SlotChange[] = [{period: previous.period, quantity: previous.quantity, sign: -1}];
    const dates = inventoryDates(changes);
    const rows = await readSlotCounts(tx, previous.equipmentId, dates);
    const equipmentSnap = await tx.get(adminDb.collection("equipment").doc(previous.equipmentId));
    const stock = equipmentSnap.data()?.totalStock;
    const updated = changeSlotCounts(rows, stock, changes);
    writeSlotCounts(tx, previous.equipmentId, updated);
    tx.update(ref, {
      status: "cancelled", cancelledAt: FieldValue.serverTimestamp(),
      cancelledBy: user.uid, updatedAt: FieldValue.serverTimestamp(),
    });
    return [...previous.period.occupiedDates];
  });
  return {success: true, reservationId, status: "cancelled", releasedDates};
}
