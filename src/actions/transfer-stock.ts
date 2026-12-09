"use server";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb, getVerifiedUser } from "@/lib/firebase-admin";
import {
  assertSlotSchema,
  readSlotCounts,
  requireSafeId,
} from "@/lib/slot-inventory-server";

// ADMIN ONLY — GreenShare-owned equipment stock transfers.
// Matching destination stock is increased; otherwise a new equipment record
// is created. Source reservations remain attached to their original item.
// No reservation, availability counter or historical equipment document is deleted.

const INVENTORY_DATES = [
  "2027-02-01",
  "2027-02-02",
  "2027-02-03",
  "2027-02-04",
] as const;

export interface TransferStockInput {
  equipmentId: string;
  destinationLocationId: string;
  quantity: number;
}

export interface TransferStockResult {
  success: true;
  transferId: string;
  sourceEquipmentId: string;
  destinationEquipmentId: string;
  sourceLocationId: string;
  destinationLocationId: string;
  transferredQuantity: number;
  remainingQuantity: number;
  sourceArchived: boolean;
  destinationMerged: boolean;
}

export interface TransferStockPreview {
  sourceEquipmentId: string;
  sourceLocationId: string;
  sourceQuantity: number;
  maximumReservedAtOnce: number;
  maximumTransferable: number;
}

// Only identical GreenShare products with the same rental conditions can share
// one stock record. Never merge by name alone.
const MATCH_FIELDS = [
  "name", "brand", "model", "category", "equipmentType", "subcategory",
  "powerSource", "condition", "batteryPlatform", "batteryIncluded",
  "dailyPricePence",
] as const;

function sameProduct(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  return MATCH_FIELDS.every((key) => (a[key] ?? null) === (b[key] ?? null));
}

function requireQuantity(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) ||
      value < 1 || value > 50) {
    throw new Error("Transfer quantity must be a whole number between 1 and 50.");
  }
  return value;
}

function requireStock(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) ||
      value < 1 || value > 50) {
    throw new Error("The source stock value is invalid.");
  }
  return value;
}

async function requireAdministrator(idToken: string): Promise<string> {
  const user = await getVerifiedUser(idToken);
  if (user.role !== "admin") throw new Error("Administrator access required.");
  return user.uid;
}

function requireTransferableEquipment(data: Record<string, unknown> | undefined): {
  sourceLocationId: string;
  stock: number;
} {
  if (!data) throw new Error("Equipment not found.");
  if (data.ownership !== "greenshare") {
    throw new Error("Community-owned equipment cannot be transferred here.");
  }
  if (data.active !== true || data.approvalStatus !== "approved") {
    throw new Error("Only active, approved equipment can be transferred.");
  }
  const sourceLocationId = requireSafeId(
    data.currentLocationId ?? data.libraryId,
    "source collection point",
  );
  return { sourceLocationId, stock: requireStock(data.totalStock) };
}

function requireSlotCapacity(
  stock: number,
  rows: readonly { morning: number; evening: number }[],
): { maximumReservedAtOnce: number; maximumTransferable: number } {
  let maximumReservedAtOnce = 0;
  for (const { morning, evening } of rows) {
    if (morning > stock || evening > stock) {
      throw new Error("Existing reservation occupancy exceeds the stock level.");
    }
    maximumReservedAtOnce = Math.max(maximumReservedAtOnce, morning, evening);
  }
  return {
    maximumReservedAtOnce,
    maximumTransferable: stock - maximumReservedAtOnce,
  };
}

/** Preview is informational: the transfer action rechecks everything atomically. */
export async function previewAdminStockTransfer(
  idToken: string,
  equipmentIdInput: string,
): Promise<TransferStockPreview> {
  await requireAdministrator(idToken);
  const equipmentId = requireSafeId(equipmentIdInput, "equipment ID");
  const equipmentRef = adminDb.collection("equipment").doc(equipmentId);

  return adminDb.runTransaction(async (tx) => {
    await assertSlotSchema(tx);
    const equipment = await tx.get(equipmentRef);
    const { sourceLocationId, stock } = requireTransferableEquipment(equipment.data());
    const rows = await readSlotCounts(tx, equipmentId, INVENTORY_DATES);
    const capacity = requireSlotCapacity(stock, rows);
    return {
      sourceEquipmentId: equipmentId,
      sourceLocationId,
      sourceQuantity: stock,
      ...capacity,
    };
  }, { readOnly: true });
}

/**
 * Transfers all or some unreserved units, with serializable inventory checks.
 * Source equipment is archived only if its entire stock is transferred.
 * The destination inventory is merged with a matching active product if
 * possible; otherwise a separate bookable product record is created.
 */
export async function transferAdminStock(
  idToken: string,
  input: TransferStockInput,
): Promise<TransferStockResult> {
  const adminUid = await requireAdministrator(idToken);
  if (!input || typeof input !== "object") {
    throw new Error("Transfer details are required.");
  }
  const equipmentId = requireSafeId(input.equipmentId, "equipment ID");
  const destinationLocationId = requireSafeId(
    input.destinationLocationId, "destination collection point",
  );
  const quantity = requireQuantity(input.quantity);

  const equipmentRef = adminDb.collection("equipment").doc(equipmentId);
  const destinationRef = adminDb.collection("libraries").doc(destinationLocationId);
  const createdEquipmentRef = adminDb.collection("equipment").doc();
  const targetInventoryQuery = adminDb.collection("equipment")
    .where("currentLocationId", "==", destinationLocationId);
  const transferRef = adminDb.collection("inventoryTransfers").doc();

  return adminDb.runTransaction(async (tx) => {
    // Every transaction read occurs before any write, including the schema gate.
    await assertSlotSchema(tx);
    const sourceSnapshot = await tx.get(equipmentRef);
    const source = sourceSnapshot.data();
    const { sourceLocationId, stock } = requireTransferableEquipment(source);
    if (sourceLocationId === destinationLocationId) {
      throw new Error("Source and destination must be different collection points.");
    }

    const sourceLocationRef = adminDb.collection("libraries").doc(sourceLocationId);
    const [sourceLocation, destinationLocation, slots, targetInventory] = await Promise.all([
      tx.get(sourceLocationRef),
      tx.get(destinationRef),
      readSlotCounts(tx, equipmentId, INVENTORY_DATES),
      tx.get(targetInventoryQuery),
    ]);
    if (!sourceLocation.exists || sourceLocation.data()?.active !== true) {
      throw new Error("The source collection point is inactive or missing.");
    }
    if (!destinationLocation.exists || destinationLocation.data()?.active !== true) {
      throw new Error("The destination collection point is inactive or missing.");
    }

    const { maximumTransferable } = requireSlotCapacity(stock, slots);
    if (quantity > maximumTransferable) {
      throw new Error(
        `Only ${maximumTransferable} unit(s) can be transferred while existing bookings are protected.`,
      );
    }

    // Check for active reservations not represented in slot counters. Such a
    // mismatch must fail closed rather than allow a full inventory transfer.
    const activeReservationQuery = adminDb.collection("reservations")
      .where("equipmentId", "==", equipmentId)
      .where("status", "==", "active");
    const activeReservations = await tx.get(activeReservationQuery);
    if (quantity === stock && !activeReservations.empty) {
      throw new Error("Cannot transfer all stock while active reservations exist.");
    }

    const remainingQuantity = stock - quantity;
    const sourceArchived = remainingQuantity === 0;

    const matches = targetInventory.docs.filter((doc) => {
      const item = doc.data();
      return doc.id !== equipmentId && item.active === true &&
        item.approvalStatus === "approved" && item.ownership === "greenshare" &&
        (item.currentLocationId ?? item.libraryId) === destinationLocationId &&
        sameProduct(source!, item);
    });
    // If multiple identical rows exist from earlier transfers, use one stable
    // record as the destination. Do not silently rewrite their reservations.
    matches.sort((a, b) => a.id.localeCompare(b.id));
    const existingTarget = matches[0];
    const targetStock = existingTarget?.data().totalStock;
    if (existingTarget &&
        (typeof targetStock !== "number" || !Number.isSafeInteger(targetStock) ||
         targetStock < 1 || targetStock + quantity > 50)) {
      throw new Error("Destination stock would exceed the 50-unit inventory limit.");
    }
    const destinationEquipmentId = existingTarget?.id ?? createdEquipmentRef.id;
    const destinationMerged = Boolean(existingTarget);

    // Copy product information only. Never copy the old document's identity,
    // location, reservation counters, moderation workflow or audit timestamps.
    // Undefined legacy optional fields are normal and are omitted safely.
    const product = source!;
    const fields = [
      "name", "description", "brand", "model", "category", "equipmentType",
      "subcategory", "powerSource", "condition", "batteryPlatform",
      "batteryIncluded", "dailyPricePence",
    ] as const;
    const productFields: Record<string, unknown> = {};
    for (const key of fields) {
      if (product[key] !== undefined) productFields[key] = product[key];
    }

    if (existingTarget) {
      tx.update(existingTarget.ref, {
        totalStock: (targetStock as number) + quantity,
        updatedBy: adminUid,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      tx.create(createdEquipmentRef, {
        ...productFields,
        id: createdEquipmentRef.id,
        currentLocationId: destinationLocationId,
        libraryId: destinationLocationId,
        totalStock: quantity,
        ownership: "greenshare",
        ownerId: null,
        approvalStatus: "approved",
        active: true,
        transferredFromEquipmentId: equipmentId,
        transferredByTransferId: transferRef.id,
        createdBy: adminUid,
        updatedBy: adminUid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    tx.update(equipmentRef, {
      totalStock: remainingQuantity,
      ...(sourceArchived ? {
        active: false,
        approvalStatus: "inactive",
        archivedAt: FieldValue.serverTimestamp(),
        archivedBy: adminUid,
      } : {}),
      updatedBy: adminUid,
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.create(transferRef, {
      sourceEquipmentId: equipmentId,
      destinationEquipmentId,
      destinationMerged,
      sourceLocationId,
      destinationLocationId,
      quantity,
      sourceStockBefore: stock,
      sourceStockAfter: remainingQuantity,
      sourceArchived,
      destinationStockBefore: destinationMerged ? targetStock : 0,
      destinationStockAfter: destinationMerged ? (targetStock as number) + quantity : quantity,
      actorUid: adminUid,
      createdAt: FieldValue.serverTimestamp(),
    });

    return {
      success: true as const,
      transferId: transferRef.id,
      sourceEquipmentId: equipmentId,
      destinationEquipmentId,
      destinationMerged,
      sourceLocationId,
      destinationLocationId,
      transferredQuantity: quantity,
      remainingQuantity,
      sourceArchived,
    };
  });
}
