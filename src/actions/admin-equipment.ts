"use server";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb, getVerifiedUser } from "@/lib/firebase-admin";

// GreenShare admin inventory management.
// Community-owned listings must continue through Equipment Approvals.
// All stock/archive decisions are checked again in Firestore transactions.

const CATEGORIES = [
  "power_tools", "garden", "generators", "compressors",
  "batteries_chargers", "solar_energy",
] as const;
const EQUIPMENT_TYPES = ["tool", "sustainability_equipment"] as const;
const POWER_SOURCES = [
  "battery", "corded", "petrol", "diesel", "solar", "manual",
] as const;
const CONDITIONS = ["A", "B", "C"] as const;
const BOOKING_DATES = [
  "2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04",
];

export interface AdminEquipmentInput {
  name: string;
  description: string;
  brand: string;
  model: string;
  category: (typeof CATEGORIES)[number];
  // Optional during transition: older forms and equipment do not yet store this.
  equipmentType?: (typeof EQUIPMENT_TYPES)[number];
  subcategory: string;
  powerSource: (typeof POWER_SOURCES)[number];
  condition: (typeof CONDITIONS)[number];
  batteryPlatform: string;
  batteryIncluded: boolean;
  currentLocationId: string;
  totalStock: number;
  dailyPricePence: number;
}

export interface AdminEquipmentRecord extends AdminEquipmentInput {
  id: string;
  ownership: string;
  approvalStatus: string;
  active: boolean;
  ownerId: string | null;
}

function requireId(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim() ||
      value.length > 150 || value.includes("/")) {
    throw new Error(`Invalid ${label}.`);
  }
  return value.trim();
}

function requireText(value: unknown, label: string, max: number, min = 0): string {
  if (typeof value !== "string") throw new Error(`Invalid ${label}.`);
  const result = value.trim();
  if (result.length < min || result.length > max) {
    throw new Error(`${label} must contain ${min}–${max} characters.`);
  }
  return result;
}

function requireInteger(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) ||
      value < min || value > max) {
    throw new Error(`${label} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

function assessmentEquipmentType(
  type: unknown,
  category: AdminEquipmentInput["category"]
): (typeof EQUIPMENT_TYPES)[number] {
  // Preserve the previous catalogue classification for legacy documents.
  if (type === undefined || type === null || type === "") {
    return category === "solar_energy" ? "sustainability_equipment" : "tool";
  }
  if (typeof type === "string" && (EQUIPMENT_TYPES as readonly string[]).includes(type)) {
    return type as (typeof EQUIPMENT_TYPES)[number];
  }
  throw new Error("Invalid equipment type. Choose Tool or Sustainability Equipment.");
}

function validateInput(input: AdminEquipmentInput): AdminEquipmentInput {
  if (!input || typeof input !== "object") {
    throw new Error("Equipment details are required.");
  }
  if (!CATEGORIES.includes(input.category)) throw new Error("Invalid equipment category.");
  if (!POWER_SOURCES.includes(input.powerSource)) throw new Error("Invalid power source.");
  if (!CONDITIONS.includes(input.condition)) throw new Error("Invalid condition grade.");
  if (typeof input.batteryIncluded !== "boolean") {
    throw new Error("Invalid battery inclusion value.");
  }
  return {
    name: requireText(input.name, "Name", 100, 3),
    description: requireText(input.description, "Description", 2000),
    brand: requireText(input.brand, "Brand", 100),
    model: requireText(input.model, "Model", 100),
    category: input.category,
    equipmentType: assessmentEquipmentType(input.equipmentType, input.category),
    subcategory: requireText(input.subcategory, "Subcategory", 100, 1),
    powerSource: input.powerSource,
    condition: input.condition,
    batteryPlatform: requireText(input.batteryPlatform, "Battery platform", 100),
    batteryIncluded: input.batteryIncluded,
    currentLocationId: requireId(input.currentLocationId, "collection point"),
    totalStock: requireInteger(input.totalStock, "Stock", 1, 50),
    dailyPricePence: requireInteger(input.dailyPricePence, "Daily price in pence", 0, 50000),
  };
}

async function requireAdmin(idToken: string): Promise<string> {
  const user = await getVerifiedUser(idToken);
  if (user.role !== "admin") throw new Error("Administrator access required.");
  return user.uid;
}

function readString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function readNumber(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) ? value : 0;
}

export async function getAdminEquipment(idToken: string): Promise<AdminEquipmentRecord[]> {
  await requireAdmin(idToken);
  const snapshot = await adminDb.collection("equipment").limit(500).get();
  return snapshot.docs.map((document) => {
    const data = document.data();
    return {
      id: document.id,
      name: readString(data.name),
      description: readString(data.description),
      brand: readString(data.brand),
      model: readString(data.model),
      category: data.category as AdminEquipmentInput["category"],
      equipmentType: assessmentEquipmentType(
        data.equipmentType,
        data.category as AdminEquipmentInput["category"]
      ),
      subcategory: readString(data.subcategory),
      powerSource: data.powerSource as AdminEquipmentInput["powerSource"],
      condition: data.condition as AdminEquipmentInput["condition"],
      batteryPlatform: readString(data.batteryPlatform),
      batteryIncluded: data.batteryIncluded === true,
      currentLocationId: readString(data.currentLocationId, readString(data.libraryId)),
      totalStock: readNumber(data.totalStock),
      dailyPricePence: readNumber(data.dailyPricePence),
      ownership: readString(data.ownership),
      approvalStatus: readString(data.approvalStatus),
      active: data.active === true,
      ownerId: typeof data.ownerId === "string" ? data.ownerId : null,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export async function createAdminEquipment(
  idToken: string,
  rawInput: AdminEquipmentInput
): Promise<{ id: string }> {
  const adminUid = await requireAdmin(idToken);
  const input = validateInput(rawInput);
  const locationRef = adminDb.collection("libraries").doc(input.currentLocationId);
  const equipmentRef = adminDb.collection("equipment").doc();

  await adminDb.runTransaction(async (transaction) => {
    const location = await transaction.get(locationRef);
    if (!location.exists || location.data()?.active !== true) {
      throw new Error("The collection point is not active.");
    }
    transaction.create(equipmentRef, {
      ...input,
      id: equipmentRef.id,
      ownership: "greenshare",
      ownerId: null,
      libraryId: input.currentLocationId,
      approvalStatus: "approved",
      active: true,
      createdBy: adminUid,
      updatedBy: adminUid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return { id: equipmentRef.id };
}

// Transactional stock checks cover every date in the assessed booking window,
// including 4 February (the scheduled return date for 3 February rentals).
export async function updateAdminEquipment(
  idToken: string,
  equipmentIdInput: string,
  rawInput: AdminEquipmentInput
): Promise<{ success: true }> {
  const adminUid = await requireAdmin(idToken);
  const equipmentId = requireId(equipmentIdInput, "equipment ID");
  const input = validateInput(rawInput);
  const equipmentRef = adminDb.collection("equipment").doc(equipmentId);
  const locationRef = adminDb.collection("libraries").doc(input.currentLocationId);
  const availabilityRefs = BOOKING_DATES.map((date) =>
    adminDb.collection("availability").doc(`${equipmentId}_${date}`)
  );
  const reservationsQuery = adminDb.collection("reservations")
    .where("equipmentId", "==", equipmentId)
    .where("status", "==", "active");

  await adminDb.runTransaction(async (transaction) => {
    // Firestore requires every read before the first write.
    const [equipmentSnapshot, locationSnapshot, activeReservations, ...availabilitySnapshots] =
      await Promise.all([
        transaction.get(equipmentRef),
        transaction.get(locationRef),
        transaction.get(reservationsQuery),
        ...availabilityRefs.map((ref) => transaction.get(ref)),
      ]);
    if (!equipmentSnapshot.exists) throw new Error("Equipment not found.");
    const original = equipmentSnapshot.data();
    if (!original || original.ownership !== "greenshare") {
      throw new Error("Community-owned equipment must use Equipment Approvals.");
    }
    if (original.active !== true || original.approvalStatus !== "approved") {
      throw new Error("Only active approved equipment can be edited here.");
    }
    if (!locationSnapshot.exists || locationSnapshot.data()?.active !== true) {
      throw new Error("The selected collection point is inactive.");
    }
    if (original.currentLocationId !== input.currentLocationId && !activeReservations.empty) {
      throw new Error("Cannot relocate equipment while it has active reservations.");
    }

    for (let index = 0; index < availabilitySnapshots.length; index++) {
      const snapshot = availabilitySnapshots[index];
      if (!snapshot.exists) continue;
      const data = snapshot.data();
      if (!data || data.equipmentId !== equipmentId || data.date !== BOOKING_DATES[index]) {
        throw new Error("Availability document is inconsistent.");
      }
      const reserved = data.reservedQuantity;
      if (typeof reserved !== "number" || !Number.isSafeInteger(reserved) ||
          reserved < 0 || reserved > input.totalStock) {
        throw new Error(
          `Stock cannot be lower than existing reservations on ${BOOKING_DATES[index]}.`
        );
      }
    }
    transaction.update(equipmentRef, {
      ...input,
      libraryId: input.currentLocationId,
      updatedBy: adminUid,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return { success: true };
}

export async function archiveAdminEquipment(
  idToken: string,
  equipmentIdInput: string
): Promise<{ success: true }> {
  const adminUid = await requireAdmin(idToken);
  const equipmentId = requireId(equipmentIdInput, "equipment ID");
  const equipmentRef = adminDb.collection("equipment").doc(equipmentId);
  const activeQuery = adminDb.collection("reservations")
    .where("equipmentId", "==", equipmentId)
    .where("status", "==", "active");

  await adminDb.runTransaction(async (transaction) => {
    const [equipmentSnapshot, activeReservations] = await Promise.all([
      transaction.get(equipmentRef),
      transaction.get(activeQuery),
    ]);
    if (!equipmentSnapshot.exists) throw new Error("Equipment not found.");
    const data = equipmentSnapshot.data();
    if (!data || data.ownership !== "greenshare") {
      throw new Error("Community equipment must use its existing moderation workflow.");
    }
    if (data.active !== true) throw new Error("Equipment is already archived.");
    if (!activeReservations.empty) {
      throw new Error("Cancel or complete active reservations before archiving.");
    }
    transaction.update(equipmentRef, {
      active: false,
      approvalStatus: "inactive",
      archivedAt: FieldValue.serverTimestamp(),
      archivedBy: adminUid,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return { success: true };
}
