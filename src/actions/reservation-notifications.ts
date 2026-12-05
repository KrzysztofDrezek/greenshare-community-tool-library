"use server";

import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb, getVerifiedUser } from "@/lib/firebase-admin";

// GREENSHARE — WORKER RESERVATION NOTIFICATIONS
// Server actions only. The authenticated UID determines the owner of the
// notification collection; callers cannot request another user's messages.

export type ReservationNotificationType =
  | "reservation_changed"
  | "reservation_cancelled";

export interface ReservationNotification {
  id: string;
  type: ReservationNotificationType;
  reservationId: string;
  equipmentName: string;
  message: string;
  changes: string[];
  createdAt: string | null;
  readAt: string | null;
}

export interface MarkNotificationReadResult {
  success: true;
  notificationId: string;
}

function validDocumentId(value: unknown): value is string {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= 150 &&
    value.trim() === value &&
    value !== "." && value !== ".." &&
    !value.includes("/");
}

function timestampToIso(value: unknown): string | null {
  if (!(value instanceof Timestamp)) return null;
  return value.toDate().toISOString();
}

function safeString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0
    ? value
    : fallback;
}

async function workerUid(idToken: string): Promise<string> {
  const user = await getVerifiedUser(idToken);
  if (user.role !== "worker") {
    throw new Error("Worker access is required to view reservation notifications.");
  }
  return user.uid;
}

export async function getReservationNotifications(
  idToken: string
): Promise<ReservationNotification[]> {
  const uid = await workerUid(idToken);
  const snapshot = await adminDb
    .collection("users")
    .doc(uid)
    .collection("notifications")
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();

  return snapshot.docs
    .map((doc): ReservationNotification | null => {
      const data = doc.data();
      if (
        data.type !== "reservation_changed" &&
        data.type !== "reservation_cancelled"
      ) {
        return null;
      }

      return {
        id: doc.id,
        type: data.type,
        reservationId: safeString(data.reservationId, ""),
        equipmentName: safeString(data.equipmentName, "Equipment"),
        message: safeString(data.message, "Your reservation was updated."),
        changes: Array.isArray(data.changes)
          ? data.changes.filter((entry: unknown): entry is string =>
              typeof entry === "string" && entry.length <= 250
            ).slice(0, 10)
          : [],
        createdAt: timestampToIso(data.createdAt),
        readAt: timestampToIso(data.readAt),
      };
    })
    .filter((item): item is ReservationNotification => item !== null);
}

export async function markReservationNotificationRead(
  idToken: string,
  notificationId: string
): Promise<MarkNotificationReadResult> {
  const uid = await workerUid(idToken);
  if (!validDocumentId(notificationId)) {
    throw new Error("Invalid notification ID.");
  }

  const notificationRef = adminDb
    .collection("users")
    .doc(uid)
    .collection("notifications")
    .doc(notificationId);

  await adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(notificationRef);
    if (!snapshot.exists) {
      throw new Error("Notification not found.");
    }
    const notification = snapshot.data();
    if (!notification ||
      (notification.type !== "reservation_changed" &&
       notification.type !== "reservation_cancelled")) {
      throw new Error("Invalid reservation notification.");
    }
    if (notification.readAt == null) {
      transaction.update(notificationRef, {
        readAt: FieldValue.serverTimestamp(),
      });
    }
  });

  return { success: true, notificationId };
}
