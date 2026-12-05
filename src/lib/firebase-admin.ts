import "server-only";

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type ServiceAccount,
} from "firebase-admin/app";

import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

// ======================================================
// GREENSHARE — FIREBASE ADMIN SDK
// ======================================================
// Server-only module. Never import it into Client Components.
// Firebase Admin credentials must not be exposed via NEXT_PUBLIC_.
//
// Academic demo setup:
// Place firebase-service-account.json at the project root.
// The Next.js server loads the credentials automatically.
// ======================================================

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

if (!projectId) {
  throw new Error("Missing NEXT_PUBLIC_FIREBASE_PROJECT_ID.");
}

function loadServiceAccount(): ServiceAccount {
  const filePath = resolve(process.cwd(), "firebase-service-account.json");

  let fileContents: string;

  try {
    fileContents = readFileSync(filePath, "utf8");
  } catch {
    throw new Error(
      "Cannot read firebase-service-account.json in the project root. " +
        "Place the Firebase service account JSON next to package.json."
    );
  }

  let credentials: unknown;

  try {
    credentials = JSON.parse(fileContents) as unknown;
  } catch {
    throw new Error("firebase-service-account.json contains invalid JSON.");
  }

  if (!credentials || typeof credentials !== "object") {
    throw new Error("Firebase service account must be a JSON object.");
  }

  const account = credentials as Record<string, unknown>;

  if (
    typeof account.project_id !== "string" ||
    typeof account.client_email !== "string" ||
    typeof account.private_key !== "string" ||
    !account.private_key.includes("BEGIN PRIVATE KEY")
  ) {
    throw new Error(
      "firebase-service-account.json does not contain valid service account fields."
    );
  }

  if (account.project_id !== projectId) {
    throw new Error(
      "Firebase Admin service account project_id does not match " +
        "NEXT_PUBLIC_FIREBASE_PROJECT_ID."
    );
  }

  return {
    projectId: account.project_id,
    clientEmail: account.client_email,
    privateKey: account.private_key,
  };
}

// Reuse the Admin app during Next.js development / hot reload.
const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp({
        credential: cert(loadServiceAccount()),
        projectId,
      });

// ------------------------------------------------------
// ADMIN SERVICES
// ------------------------------------------------------

export const adminAuth = getAuth(adminApp);
export const adminDb = getFirestore(adminApp);

// ------------------------------------------------------
// AUTHENTICATED USER VERIFICATION
// ------------------------------------------------------

export async function verifyUserToken(idToken: string): Promise<string> {
  if (typeof idToken !== "string" || idToken.trim().length === 0) {
    throw new Error("Authentication token is required.");
  }

  const decodedToken = await adminAuth.verifyIdToken(idToken, true);

  return decodedToken.uid;
}

// ------------------------------------------------------
// USER PROFILE VERIFICATION
// ------------------------------------------------------

export type VerifiedUserRole = "worker" | "admin";

export interface VerifiedUser {
  uid: string;
  username: string;
  role: VerifiedUserRole;
}

export async function getVerifiedUser(
  idToken: string
): Promise<VerifiedUser> {
  const uid = await verifyUserToken(idToken);

  const profileSnapshot = await adminDb
    .collection("users")
    .doc(uid)
    .get();

  if (!profileSnapshot.exists) {
    throw new Error("User profile was not found.");
  }

  const profile = profileSnapshot.data();

  if (
    !profile ||
    profile.uid !== uid ||
    profile.active !== true ||
    typeof profile.username !== "string" ||
    profile.username.trim().length === 0 ||
    (profile.role !== "worker" && profile.role !== "admin")
  ) {
    throw new Error("User profile is invalid or inactive.");
  }

  return {
    uid,
    username: profile.username,
    role: profile.role,
  };
}

// ------------------------------------------------------
// RESERVATION PERMISSIONS
// ------------------------------------------------------

export async function requireAuthenticatedUser(
  idToken: string
): Promise<VerifiedUser> {
  return getVerifiedUser(idToken);
}

// ------------------------------------------------------
// ADMINISTRATOR PERMISSIONS
// ------------------------------------------------------

export async function requireAdmin(
  idToken: string
): Promise<VerifiedUser> {
  const user = await getVerifiedUser(idToken);

  if (user.role !== "admin") {
    throw new Error("Administrator permissions are required.");
  }

  return user;
}
