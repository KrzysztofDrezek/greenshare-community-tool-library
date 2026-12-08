"use server";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb, getVerifiedUser } from "@/lib/firebase-admin";
import { RENTAL_TERMS_VERSION } from "@/lib/rental-constants";
import { isValidReservationDate, type ReservationDate } from "@/types";
import { calculateSlotPeriod, type PickupSlot } from "@/lib/availability-slots";
import { assertSlotSchema, changeSlotCounts, inventoryDates, readSlotCounts,
  requireCount, requireSafeId, writeSlotCounts, type SlotChange } from "@/lib/slot-inventory-server";

export interface CreateReservationInput {
  equipmentId: string;
  date: string;
  rentalDays: number;
  quantity: number;
  pickupLocationId: string;
  returnLocationId: string;
  termsAccepted: boolean;
  pickupSlot?: PickupSlot;
}

export interface CreateReservationResult {
  success: true;
  reservationId: string;
  equipmentId: string;
  date: ReservationDate;
  rentalStartDate: ReservationDate;
  rentalEndDate: string;
  rentalDays: number;
  quantity: number;
  occupiedDates: string[];
  returnDeadline: string;
  dailyPricePence: number;
  totalPricePence: number;
  termsVersion: string;
  pickupSlot: PickupSlot;
}

export async function createReservation(
  idToken: string,
  input: CreateReservationInput,
): Promise<CreateReservationResult> {
  const user = await getVerifiedUser(idToken);
  if (user.role !== "worker" && user.role !== "admin")
    throw new Error("Your account cannot create reservations.");
  if (!input || typeof input !== "object") throw new Error("Reservation details are required.");

  const equipmentId = requireSafeId(input.equipmentId, "equipment ID");
  const pickupLocationId = requireSafeId(input.pickupLocationId, "pickup location");
  const returnLocationId = requireSafeId(input.returnLocationId, "return location");
  const quantity = requireCount(input.quantity, "Quantity");
  const rentalDays = requireCount(input.rentalDays, "Rental duration", 3);
  if (!isValidReservationDate(input.date))
    throw new Error("Reservations can only begin on 1, 2 or 3 February 2027.");
  if (input.termsAccepted !== true)
    throw new Error("You must accept the GreenShare Rental Terms & Conditions.");
  const date: ReservationDate = input.date;
  const pickupSlot = input.pickupSlot ?? "morning";
  const period = calculateSlotPeriod(date, rentalDays, pickupSlot);
  const changes: SlotChange[] = [{period, quantity, sign: 1}];
  const dates = inventoryDates(changes);
  const equipmentRef = adminDb.collection("equipment").doc(equipmentId);
  const pickupRef = adminDb.collection("libraries").doc(pickupLocationId);
  const returnRef = adminDb.collection("libraries").doc(returnLocationId);
  const reservationRef = adminDb.collection("reservations").doc();

  const dailyPricePence = await adminDb.runTransaction(async tx => {
    // Firestore requires every read to precede writes.
    const [equipmentSnap, pickupSnap, returnSnap] = await Promise.all([
      tx.get(equipmentRef), tx.get(pickupRef), tx.get(returnRef),
    ]);
    await assertSlotSchema(tx);
    const rows = await readSlotCounts(tx, equipmentId, dates);
    const equipment = equipmentSnap.data();
    if (!equipmentSnap.exists || !equipment || equipment.active !== true ||
        equipment.approvalStatus !== "approved")
      throw new Error("This equipment is not approved for borrowing.");
    const stock = equipment.totalStock;
    const price = equipment.dailyPricePence;
    if (!Number.isSafeInteger(stock) || stock < 1) throw new Error("Invalid equipment stock.");
    if (!Number.isSafeInteger(price) || price < 0) throw new Error("Invalid daily rate.");
    const total = price * rentalDays * quantity;
    if (!Number.isSafeInteger(total)) throw new Error("Rental price overflow.");
    if (!pickupSnap.exists || pickupSnap.data()?.active !== true ||
        equipment.currentLocationId !== pickupLocationId)
      throw new Error("The pickup location is unavailable.");
    if (!returnSnap.exists || returnSnap.data()?.active !== true)
      throw new Error("The return location is unavailable.");
    if (equipment.ownership !== "greenshare" && equipment.ownership !== "community")
      throw new Error("Invalid equipment ownership.");
    if (equipment.ownership === "community" && returnLocationId !== pickupLocationId)
      throw new Error("Community-owned equipment must return to its pickup location.");
    const updated = changeSlotCounts(rows, stock, changes);
    writeSlotCounts(tx, equipmentId, updated);
    tx.create(reservationRef, {
      id: reservationRef.id, workerId: user.uid, equipmentId, libraryId: pickupLocationId,
      date, rentalStartDate: period.rentalStartDate, rentalEndDate: period.rentalEndDate,
      rentalDays, quantity, pickupSlot, pickupFrom: period.pickupFrom,
      occupiedDates: period.occupiedDates, occupiedSlots: period.occupiedSlots,
      returnDeadline: period.returnDeadline, returnDeadlineTimeZone: "Europe/London",
      pickupLocationId, returnLocationId, status: "active", returnStatus: "not_collected",
      dailyPricePence: price, totalPricePence: total,
      termsVersion: RENTAL_TERMS_VERSION, termsAccepted: true,
      termsAcceptedAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    });
    return price as number;
  });

  return {
    success: true, reservationId: reservationRef.id, equipmentId, date,
    rentalStartDate: period.rentalStartDate, rentalEndDate: period.rentalEndDate,
    rentalDays, quantity, occupiedDates: period.occupiedDates,
    returnDeadline: period.returnDeadline,
    dailyPricePence, totalPricePence: dailyPricePence * quantity * rentalDays,
    termsVersion: RENTAL_TERMS_VERSION, pickupSlot,
  };
}
