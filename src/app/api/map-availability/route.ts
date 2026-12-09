import "server-only";

import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import {
  RENTAL_START_DATES,
  calculateSlotPeriod,
  maxBookableQuantity,
  type PickupSlot,
} from "@/lib/availability-slots";

/**
 * Requirement I: public, read-only slot availability for the three assessment dates.
 * The UI displays the maximum quantity bookable for a NEW one-day rental
 * beginning in each Morning (09:00) or Afternoon (17:00) slot.
 * This checks ALL occupied slots including return-day morning, not just the
 * pickup slot. Existing reservations and the booking write path are unchanged.
 */

type SlotPreview = { morning: number; afternoon: number };
type DatePreview = Record<string, SlotPreview>;

const DATES = [...RENTAL_START_DATES];
const OCCUPANCY_DATES = [...DATES, "2027-02-04"];
const MAX_EQUIPMENT = 500;
const MAX_AVAILABILITY = 2000;

function validNonnegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export async function GET() {
  try {
    const [equipmentSnapshot, availabilitySnapshot] = await Promise.all([
      adminDb.collection("equipment")
        .where("active", "==", true)
        .where("approvalStatus", "==", "approved")
        .limit(MAX_EQUIPMENT + 1)
        .get(),
      adminDb.collection("availability")
        .where("date", "in", OCCUPANCY_DATES)
        .limit(MAX_AVAILABILITY + 1)
        .get(),
    ]);

    // Never present incomplete results as reliable availability.
    if (equipmentSnapshot.size > MAX_EQUIPMENT ||
        availabilitySnapshot.size > MAX_AVAILABILITY) {
      throw new Error("Availability query exceeded its safety limit.");
    }

    const occupancy = new Map<string, { morning: number; evening: number }>();
    for (const doc of availabilitySnapshot.docs) {
      const row = doc.data();
      if (typeof row.equipmentId !== "string" ||
          typeof row.date !== "string" ||
          !OCCUPANCY_DATES.includes(row.date) ||
          !validNonnegativeInteger(row.reservedMorning) ||
          !validNonnegativeInteger(row.reservedEvening)) {
        throw new Error("Invalid or unmigrated slot inventory record.");
      }
      const key = `${row.equipmentId}_${row.date}`;
      if (occupancy.has(key)) {
        throw new Error("Duplicate slot inventory record.");
      }
      occupancy.set(key, {
        morning: row.reservedMorning,
        evening: row.reservedEvening,
      });
    }

    const availability: Record<string, DatePreview> = {};
    const stocks: Record<string, number> = {};

    for (const doc of equipmentSnapshot.docs) {
      const equipment = doc.data();
      const stock = equipment.totalStock;
      if (!validNonnegativeInteger(stock)) {
        // Fail closed: do not advertise stock from an invalid record.
        continue;
      }

      const byDate: DatePreview = {};
      for (const date of DATES) {
        const availableFor = (slot: PickupSlot): number => {
          const period = calculateSlotPeriod(date, 1, slot);
          return maxBookableQuantity(stock, period, (occupiedDate, occupiedSlot) => {
            const row = occupancy.get(`${doc.id}_${occupiedDate}`);
            return row ? row[occupiedSlot] : 0;
          });
        };
        byDate[date] = {
          morning: availableFor("morning"),
          afternoon: availableFor("evening"),
        };
      }

      stocks[doc.id] = stock;
      availability[doc.id] = byDate;
    }

    return NextResponse.json(
      {
        dates: DATES,
        stock: stocks,
        availability,
        description: "Maximum units for a new one-day rental by pickup date and slot.",
        updatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("Map slot availability failed:", error);
    return NextResponse.json(
      { error: "Unable to load verified slot availability." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
