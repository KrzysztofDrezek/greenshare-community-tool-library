import "server-only";

import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";

// Public read-only inventory summary. No reservation or Worker records are sent.
// Install as src/app/api/availability/route.ts with the coordinated slot rollout.
// Until inventorySlots v2 is activated, the endpoint conservatively treats the
// existing daily reservation count as occupied in both time windows.
const BOOKING_DATES = ["2027-02-01", "2027-02-02", "2027-02-03"] as const;
const INVENTORY_DATES = [...BOOKING_DATES, "2027-02-04"] as const;

type SlotCount = { morning: number; evening: number };
type EquipmentSlots = Record<string, SlotCount>;
type LegacyDateCounts = Record<string, number>;

function validCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export async function GET() {
  try {
    const [equipmentSnapshot, availabilitySnapshot, migrationSnapshot] = await Promise.all([
      adminDb.collection("equipment")
        .where("active", "==", true)
        .where("approvalStatus", "==", "approved")
        .limit(500)
        .get(),
      adminDb.collection("availability")
        .where("date", "in", [...INVENTORY_DATES])
        .limit(2000)
        .get(),
      adminDb.collection("systemConfig").doc("inventorySlots").get(),
    ]);

    // Avoid publishing a truncated snapshot as authoritative availability.
    if (equipmentSnapshot.size === 500 || availabilitySnapshot.size === 2000) {
      throw new Error("Inventory exceeds public summary limits.");
    }

    const slotModelActive =
      migrationSnapshot.data()?.version === 2 &&
      migrationSnapshot.data()?.status === "active";

    const booked = new Map<string, SlotCount>();
    for (const document of availabilitySnapshot.docs) {
      const data = document.data();
      if (typeof data.equipmentId !== "string" ||
          typeof data.date !== "string" ||
          !INVENTORY_DATES.some(date => date === data.date) ||
          document.id !== `${data.equipmentId}_${data.date}`) {
        throw new Error("Malformed availability record.");
      }

      let morning: number;
      let evening: number;
      if (slotModelActive) {
        if (!validCount(data.reservedMorning) || !validCount(data.reservedEvening)) {
          throw new Error("Slot availability was not migrated.");
        }
        morning = data.reservedMorning;
        evening = data.reservedEvening;
      } else {
        if (!validCount(data.reservedQuantity)) {
          throw new Error("Legacy availability is invalid.");
        }
        // Before coordinated migration, do not promise 17:00 availability.
        morning = data.reservedQuantity;
        evening = data.reservedQuantity;
      }
      booked.set(document.id, { morning, evening });
    }

    // Preserve the original response consumed by the existing homepage:
    // availability[equipmentId][date] is the MORNING count.
    // New UIs use availabilitySlots[equipmentId][date].morning/.evening.
    const availability: Record<string, LegacyDateCounts> = {};
    const availabilitySlots: Record<string, EquipmentSlots> = {};

    for (const document of equipmentSnapshot.docs) {
      const totalStock: unknown = document.data().totalStock;
      if (!validCount(totalStock)) continue;

      const days: LegacyDateCounts = {};
      const slots: EquipmentSlots = {};
      for (const date of INVENTORY_DATES) {
        const reserved = booked.get(`${document.id}_${date}`) ?? { morning: 0, evening: 0 };
        if (reserved.morning > totalStock || reserved.evening > totalStock) {
          throw new Error("Reserved equipment exceeds inventory stock.");
        }
        const availableMorning = totalStock - reserved.morning;
        const availableEvening = totalStock - reserved.evening;
        days[date] = availableMorning;
        slots[date] = { morning: availableMorning, evening: availableEvening };
      }
      availability[document.id] = days;
      availabilitySlots[document.id] = slots;
    }

    return NextResponse.json(
      {
        dates: BOOKING_DATES,
        availability,
        availabilitySlots,
        slotModelActive,
        updatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("Public inventory availability failed:", error);
    return NextResponse.json(
      { error: "Unable to load current equipment availability." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
