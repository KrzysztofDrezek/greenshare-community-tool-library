"use server";

import { FieldValue, GeoPoint, type DocumentData } from "firebase-admin/firestore";
import { adminDb, getVerifiedUser } from "@/lib/firebase-admin";

// GreenShare — administrator collection-point management.
// Removal means archival (active: false), not physical deletion.

export interface AdminLibrary {
  id: string;
  name: string;
  city: string;
  address: string;
  postcode: string;
  latitude: number;
  longitude: number;
  active: boolean;
}

export interface LibraryInput {
  name: string;
  city: string;
  address: string;
  postcode: string;
  latitude: number;
  longitude: number;
}

function requireDocumentId(value: unknown): string {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > 150 ||
    value.includes("/")
  ) {
    throw new Error("Invalid collection point ID.");
  }
  return value.trim();
}

function requireText(value: unknown, field: string, max: number): string {
  if (
    typeof value !== "string" ||
    value.trim().length < 2 ||
    value.trim().length > max
  ) {
    throw new Error(`${field} must contain 2–${max} characters.`);
  }
  return value.trim();
}

function validatedInput(value: LibraryInput): LibraryInput {
  if (!value || typeof value !== "object") {
    throw new Error("Collection point details are required.");
  }

  const name = requireText(value.name, "Name", 100);
  const city = requireText(value.city, "City", 80);
  const address = requireText(value.address, "Address", 180);
  const postcode = requireText(value.postcode, "Postcode", 15).toUpperCase();
  const latitude = value.latitude;
  const longitude = value.longitude;

  if (
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    typeof longitude !== "number" ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("Latitude or longitude is outside the valid range.");
  }

  return { name, city, address, postcode, latitude, longitude };
}

async function requireAdministrator(idToken: string): Promise<string> {
  const user = await getVerifiedUser(idToken);
  if (user.role !== "admin") {
    throw new Error("Administrator access is required.");
  }
  return user.uid;
}

function plainLibrary(id: string, data: DocumentData): AdminLibrary {
  const point = data.location;
  const latitude = point instanceof GeoPoint ? point.latitude : null;
  const longitude = point instanceof GeoPoint ? point.longitude : null;

  return {
    id,
    name: typeof data.name === "string" ? data.name : "",
    city: typeof data.city === "string" ? data.city : "",
    address: typeof data.address === "string" ? data.address : "",
    postcode: typeof data.postcode === "string" ? data.postcode : "",
    latitude: latitude ?? 0,
    longitude: longitude ?? 0,
    active: data.active === true,
  };
}

export async function getAdminLibraries(idToken: string): Promise<AdminLibrary[]> {
  await requireAdministrator(idToken);
  const snapshot = await adminDb.collection("libraries").limit(200).get();
  return snapshot.docs
    .map((document) => plainLibrary(document.id, document.data()))
    .sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name));
}

export async function createAdminLibrary(
  idToken: string,
  input: LibraryInput
): Promise<{ success: true; id: string }> {
  const adminUid = await requireAdministrator(idToken);
  const value = validatedInput(input);
  const ref = adminDb.collection("libraries").doc();

  await ref.create({
    id: ref.id,
    name: value.name,
    city: value.city,
    address: value.address,
    postcode: value.postcode,
    location: new GeoPoint(value.latitude, value.longitude),
    active: true,
    createdBy: adminUid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return { success: true, id: ref.id };
}

export async function updateAdminLibrary(
  idToken: string,
  libraryId: string,
  input: LibraryInput
): Promise<{ success: true; id: string }> {
  const adminUid = await requireAdministrator(idToken);
  const id = requireDocumentId(libraryId);
  const value = validatedInput(input);
  const ref = adminDb.collection("libraries").doc(id);

  await adminDb.runTransaction(async (transaction) => {
    const document = await transaction.get(ref);
    if (!document.exists) throw new Error("Collection point not found.");
    if (document.data()?.active !== true) {
      throw new Error("Archived collection points cannot be edited.");
    }

    transaction.update(ref, {
      name: value.name,
      city: value.city,
      address: value.address,
      postcode: value.postcode,
      location: new GeoPoint(value.latitude, value.longitude),
      updatedBy: adminUid,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return { success: true, id };
}

export async function archiveAdminLibrary(
  idToken: string,
  libraryId: string
): Promise<{ success: true; id: string }> {
  const adminUid = await requireAdministrator(idToken);
  const id = requireDocumentId(libraryId);
  const libraryRef = adminDb.collection("libraries").doc(id);

  // Queries are part of the same transaction as the archive update.
  // Equipment references and pending reservations must be moved or
  // resolved before a collection point can be archived.
  const equipmentQuery = adminDb.collection("equipment")
    .where("currentLocationId", "==", id)
    .where("active", "==", true)
    .limit(1);

  const pickupQuery = adminDb.collection("reservations")
    .where("pickupLocationId", "==", id)
    .where("status", "==", "active")
    .limit(1);

  const returnQuery = adminDb.collection("reservations")
    .where("returnLocationId", "==", id)
    .where("status", "==", "active")
    .limit(1);

  await adminDb.runTransaction(async (transaction) => {
    const [library, equipment, pickups, returns] = await Promise.all([
      transaction.get(libraryRef),
      transaction.get(equipmentQuery),
      transaction.get(pickupQuery),
      transaction.get(returnQuery),
    ]);

    if (!library.exists) throw new Error("Collection point not found.");
    if (library.data()?.active !== true) {
      throw new Error("This collection point is already archived.");
    }
    if (!equipment.empty) {
      throw new Error("Move or deactivate equipment before archiving this point.");
    }
    if (!pickups.empty || !returns.empty) {
      throw new Error("Resolve active reservations before archiving this point.");
    }

    transaction.update(libraryRef, {
      active: false,
      archivedBy: adminUid,
      archivedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return { success: true, id };
}
