/**
 * GreenShare demonstration booking occupancy model.
 *
 * All calendar dates are in February 2027 (Europe/London = UTC).
 * Bookable paid rental dates: 1–3 February 2027.
 * The equipment is assumed returned by 15:00 the day after the last paid
 * rental day, and automatically available for a NEW pickup from 17:00.
 *
 * The two daily slots represent stock occupancy, not two independent rentals
 * of a single physical item in the same slot.
 *
 * IMPORTANT: This is a pure shared model. Do not switch live booking writes
 * to slot documents until existing reservations have been reconciled and every
 * create/edit/cancel pathway uses the same transactional slot accounting.
 */

export const RENTAL_START_DATES = [
  "2027-02-01",
  "2027-02-02",
  "2027-02-03",
] as const;

export type RentalStartDate = (typeof RENTAL_START_DATES)[number];
export type PickupSlot = "morning" | "evening";
export type StockSlot = { date: string; slot: PickupSlot };
export type StockSlotKey = `${string}_${PickupSlot}`;

export const EVENING_PICKUP_HOUR = 17;
export const RETURN_DEADLINE_HOUR = 15;

export interface RentalSlotPeriod {
  rentalStartDate: RentalStartDate;
  rentalEndDate: string;
  returnDate: string;
  returnDeadline: string;
  pickupSlot: PickupSlot;
  pickupFrom: string;
  occupiedDates: string[];
  occupiedSlots: StockSlot[];
}

function addDays(date: string, count: number): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime())) {
    throw new Error("Invalid rental date.");
  }
  parsed.setUTCDate(parsed.getUTCDate() + count);
  return parsed.toISOString().slice(0, 10);
}

function isRentalDate(date: string): date is RentalStartDate {
  return RENTAL_START_DATES.some((allowed) => allowed === date);
}

export function stockSlotKey(date: string, slot: PickupSlot): StockSlotKey {
  if (!/^2027-02-0[1-4]$/.test(date)) {
    throw new Error(`Invalid inventory slot date: ${date}.`);
  }
  if (slot !== "morning" && slot !== "evening") {
    throw new Error("Invalid pickup slot.");
  }
  return `${date}_${slot}`;
}

export function calculateSlotPeriod(
  startDate: string,
  rentalDays: number,
  pickupSlot: PickupSlot = "morning",
): RentalSlotPeriod {
  if (!isRentalDate(startDate)) {
    throw new Error("Rental start date must be 1, 2 or 3 February 2027.");
  }
  if (!Number.isSafeInteger(rentalDays) || rentalDays < 1 || rentalDays > 3) {
    throw new Error("Rental duration must be 1–3 whole days.");
  }
  if (pickupSlot !== "morning" && pickupSlot !== "evening") {
    throw new Error("Invalid pickup slot.");
  }

  const rentalEndDate = addDays(startDate, rentalDays - 1);
  if (rentalEndDate > RENTAL_START_DATES[2]) {
    throw new Error("Paid rental days must end by 3 February 2027.");
  }
  const returnDate = addDays(rentalEndDate, 1);
  const occupiedDates: string[] = [];
  const occupiedSlots: StockSlot[] = [];

  for (let date: string = startDate; date <= returnDate; date = addDays(date, 1)) {
    occupiedDates.push(date);
    if (date === returnDate) {
      // Due 15:00; available again from 17:00.
      occupiedSlots.push({ date, slot: "morning" });
    } else {
      if (date !== startDate || pickupSlot === "morning") {
        occupiedSlots.push({ date, slot: "morning" });
      }
      occupiedSlots.push({ date, slot: "evening" });
    }
  }

  return {
    rentalStartDate: startDate as RentalStartDate,
    rentalEndDate,
    returnDate,
    returnDeadline: `${returnDate}T15:00:00.000Z`,
    pickupSlot,
    pickupFrom: pickupSlot === "evening"
      ? `${startDate}T17:00:00.000Z`
      : `${startDate}T09:00:00.000Z`,
    occupiedDates,
    occupiedSlots,
  };
}

/**
 * Return the maximum bookable quantity over the ENTIRE intended period.
 * All slot counts must come from one consistent snapshot when calculating
 * transactional availability. Do not treat missing inventory as zero stock.
 */
export function maxBookableQuantity(
  totalStock: number,
  period: Pick<RentalSlotPeriod, "occupiedSlots">,
  reservedForSlot: (date: string, slot: PickupSlot) => number,
): number {
  if (!Number.isSafeInteger(totalStock) || totalStock < 0) {
    throw new Error("Invalid total inventory.");
  }
  let minimum = totalStock;
  for (const { date, slot } of period.occupiedSlots) {
    const reserved = reservedForSlot(date, slot);
    if (!Number.isSafeInteger(reserved) || reserved < 0 || reserved > totalStock) {
      throw new Error(`Inconsistent booked quantity for ${date} ${slot}.`);
    }
    minimum = Math.min(minimum, totalStock - reserved);
  }
  return minimum;
}

/** Group a reservation's occupied slots by date, for UI and documentation. */
export function slotsByDate(period: RentalSlotPeriod): Record<string, PickupSlot[]> {
  const grouped: Record<string, PickupSlot[]> = {};
  for (const { date, slot } of period.occupiedSlots) {
    (grouped[date] ??= []).push(slot);
  }
  return grouped;
}
