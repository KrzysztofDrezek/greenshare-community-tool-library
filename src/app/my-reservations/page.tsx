"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PickupSlot } from "@/lib/availability-slots";

import { auth } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { cancelReservation } from "@/actions/cancel-reservation";
import { workerEditReservation } from "@/actions/worker-edit-reservation";
import { getMyReservations, type MyReservation } from "@/actions/my-reservations";
import {
  getReservationNotifications,
  markReservationNotificationRead,
  type ReservationNotification,
} from "@/actions/reservation-notifications";

type Filter = "active" | "history" | "all";

const RENTAL_DATES = ["2027-02-01", "2027-02-02", "2027-02-03"] as const;

function formatMoney(pence: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

function formatCalendarDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Not available";
  const date = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", day: "numeric", month: "long", year: "numeric",
  }).format(date);
}

function formatReturnDeadline(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", day: "numeric", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(date);
}

function addDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function todayInLondon(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function statusLabel(value: string): string {
  switch (value) {
    case "active": return "Active";
    case "cancelled": return "Cancelled";
    case "completed": return "Completed";
    default: return value.replaceAll("_", " ");
  }
}

// Existing read action may not yet expose pickupSlot. Legacy bookings are Morning.
// The new read action will preserve this field after the slot migration.
function reservationPickupSlot(item: MyReservation): PickupSlot {
  const value = (item as MyReservation & { pickupSlot?: unknown }).pickupSlot;
  return value === "evening" ? "evening" : "morning";
}

function canModify(item: MyReservation): boolean {
  return item.status === "active" &&
    item.returnStatus === "not_collected" &&
    item.rentalStartDate > todayInLondon();
}

function ReservationCard({ item, busy, onEdit, onCancel }: {
  item: MyReservation;
  busy: boolean;
  onEdit: (item: MyReservation) => void;
  onCancel: (item: MyReservation) => void;
}) {
  const isCancelled = item.status === "cancelled";
  const modificationAllowed = canModify(item);

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-slate-900">{item.equipmentName}</h3>
          {item.equipmentBrand && <p className="mt-1 text-sm text-slate-500">{item.equipmentBrand}</p>}
          <p className="mt-2 break-all text-xs text-slate-500">Reference: {item.id}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${
          isCancelled ? "bg-slate-100 text-slate-700" :
            item.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
        }`}>{statusLabel(item.status)}</span>
      </div>

      <div className="mt-6 grid gap-5 text-sm sm:grid-cols-2">
        <div><p className="text-slate-500">Rental start</p><p className="mt-1 font-semibold">{formatCalendarDate(item.rentalStartDate)}</p></div>
        <div><p className="text-slate-500">Final rental day</p><p className="mt-1 font-semibold">{formatCalendarDate(item.rentalEndDate)}</p></div>
        <div><p className="text-slate-500">Rental duration</p><p className="mt-1 font-semibold">{item.rentalDays} {item.rentalDays === 1 ? "day" : "days"}</p></div>
        <div><p className="text-slate-500">Pickup time</p><p className="mt-1 font-semibold">{reservationPickupSlot(item) === "evening" ? "Afternoon (17:00)" : "Morning (09:00)"}</p></div>
        <div><p className="text-slate-500">Quantity</p><p className="mt-1 font-semibold">{item.quantity}</p></div>
        <div><p className="text-slate-500">Pickup location</p><p className="mt-1 font-semibold">{item.pickupLocationName}</p></div>
        <div><p className="text-slate-500">Return location</p><p className="mt-1 font-semibold">{item.returnLocationName}</p></div>
        <div><p className="text-slate-500">Daily price per unit</p><p className="mt-1 font-semibold">{formatMoney(item.dailyPricePence)}</p></div>
        <div><p className="text-slate-500">Return status</p><p className="mt-1 font-semibold capitalize">{item.returnStatus.replaceAll("_", " ")}</p></div>
      </div>

      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-sm font-semibold text-amber-950">Return deadline</p>
        <p className="mt-1 text-lg font-bold text-amber-900">{formatReturnDeadline(item.returnDeadline)}</p>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
        <div>
          <p className="text-sm text-slate-500">Total rental price</p>
          <p className="text-2xl font-bold text-emerald-800">{formatMoney(item.totalPricePence)}</p>
        </div>
        {modificationAllowed && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => onEdit(item)}
              className="rounded-xl border border-emerald-700 bg-white px-4 py-3 font-semibold text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-50">
              Edit Reservation
            </button>
            <button type="button" disabled={busy} onClick={() => onCancel(item)}
              className="rounded-xl border border-red-300 bg-white px-4 py-3 font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50">
              Cancel Reservation
            </button>
          </div>
        )}
      </div>
      {item.status === "active" && !modificationAllowed && (
        <p className="mt-3 text-xs text-slate-500">
          Online changes are available only before the rental start date and before the equipment has been collected.
        </p>
      )}
    </article>
  );
}

function EditReservationModal({ item, saving, error, onClose, onSave }: {
  item: MyReservation;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (date: string, days: number, quantity: number, pickupSlot: PickupSlot) => Promise<void>;
}) {
  const [date, setDate] = useState(item.rentalStartDate);
  const [days, setDays] = useState(item.rentalDays);
  const [quantity, setQuantity] = useState(item.quantity);
  const [pickupSlot, setPickupSlot] = useState<PickupSlot>(reservationPickupSlot(item));
  const [formError, setFormError] = useState("");

  const dateIndex = RENTAL_DATES.findIndex((value) => value === date);
  const maxDays = dateIndex === -1 ? 1 : RENTAL_DATES.length - dateIndex;
  const validDays = Number.isSafeInteger(days) && days >= 1 && days <= maxDays;
  const validQuantity = Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= 50;
  const validDate = dateIndex >= 0 && date > todayInLondon();
  const valid = validDate && validDays && validQuantity;
  const endDate = validDays ? addDays(date, days - 1) : "";
  const returnDate = validDays ? addDays(date, days) : "";
  const estimate = item.dailyPricePence * quantity * days;

  useEffect(() => {
    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) onClose();
    }
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [onClose, saving]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!valid) {
      setFormError("Choose a valid date, duration and quantity.");
      return;
    }
    setFormError("");
    await onSave(date, days, quantity, pickupSlot);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="edit-reservation-heading"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="edit-reservation-heading" className="text-2xl font-bold">Edit Reservation</h2>
            <p className="mt-1 text-sm text-slate-600">{item.equipmentName}</p>
          </div>
          <button type="button" aria-label="Close editing window" disabled={saving} onClick={onClose}
            className="rounded-lg px-3 py-1 text-2xl text-slate-600 hover:bg-slate-100 disabled:opacity-50">×</button>
        </div>
        <p className="mt-3 break-all text-xs text-slate-500">Reference: {item.id}</p>
        <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 space-y-5">
          <div>
            <label htmlFor="edit-rental-date" className="mb-2 block text-sm font-semibold">Rental start date</label>
            <select id="edit-rental-date" value={date} onChange={(event) => {
              const selected = event.target.value;
              setDate(selected);
              const index = RENTAL_DATES.findIndex((value) => value === selected);
              setDays((previous) => Math.min(previous, index >= 0 ? RENTAL_DATES.length - index : 1));
              setFormError("");
            }} className="w-full rounded-lg border border-slate-300 bg-white p-3">
              {RENTAL_DATES.map((value) => (
                <option key={value} value={value} disabled={value <= todayInLondon()}>{formatCalendarDate(value)}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-rental-days" className="mb-2 block text-sm font-semibold">Rental duration</label>
              <select id="edit-rental-days" value={days} onChange={(event) => { setDays(Number(event.target.value)); setFormError(""); }}
                className="w-full rounded-lg border border-slate-300 bg-white p-3">
                {Array.from({ length: maxDays }, (_, index) => index + 1).map((value) => (
                  <option key={value} value={value}>{value} {value === 1 ? "day" : "days"}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-rental-quantity" className="mb-2 block text-sm font-semibold">Quantity</label>
              <input id="edit-rental-quantity" type="number" min={1} max={50} step={1} required value={quantity}
                onChange={(event) => { setQuantity(Number(event.target.value)); setFormError(""); }}
                className="w-full rounded-lg border border-slate-300 bg-white p-3" />
            </div>
          </div>
          <div>
            <label htmlFor="edit-pickup-slot" className="mb-2 block text-sm font-semibold">Pickup time</label>
            <select id="edit-pickup-slot" value={pickupSlot}
              onChange={(event) => { setPickupSlot(event.target.value as PickupSlot); setFormError(""); }}
              className="w-full rounded-lg border border-slate-300 bg-white p-3">
              <option value="morning">Morning — from 09:00</option>
              <option value="evening">Afternoon — from 17:00</option>
            </select>
            <p className="mt-1 text-xs text-slate-500">Availability is checked for the full rental period including the return morning.</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950">
            <p>Final rental day: <strong>{endDate ? formatCalendarDate(endDate) : "Invalid duration"}</strong></p>
            <p className="mt-2">Return by: <strong>{returnDate ? `${formatCalendarDate(returnDate)}, 15:00` : "Invalid duration"}</strong></p>
            <p className="mt-3 border-t border-emerald-200 pt-3 text-lg">Estimated total: <strong>{valid ? formatMoney(estimate) : "—"}</strong></p>
            <p className="mt-2 text-xs">Availability is checked securely when saving. Pickup and return locations will not change.</p>
          </div>
          {(formError || error) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError || error}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" disabled={saving} onClick={onClose}
              className="rounded-xl border border-slate-300 px-5 py-3 font-semibold hover:bg-slate-50 disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={!valid || saving}
              className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function MyReservationsPage() {
  const router = useRouter();
  const { firebaseUser, profile, loading: authLoading } = useAuth();
  const userRole = profile?.role;

  const [reservations, setReservations] = useState<MyReservation[]>([]);
  const [notifications, setNotifications] = useState<ReservationNotification[]>([]);
  const [notificationsError, setNotificationsError] = useState("");
  const [showReadNotifications, setShowReadNotifications] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<MyReservation | null>(null);
  const [filter, setFilter] = useState<Filter>("active");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadReservations = useCallback(async (isRefresh = false) => {
    if (!firebaseUser) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const token = await firebaseUser.getIdToken();
      const [reservationsResult, notificationsResult] = await Promise.allSettled([
        getMyReservations(token),
        userRole === "worker"
          ? getReservationNotifications(token)
          : Promise.resolve([] as ReservationNotification[]),
      ]);
      if (reservationsResult.status === "rejected") throw reservationsResult.reason;
      setReservations(reservationsResult.value);
      if (notificationsResult.status === "fulfilled") {
        setNotifications(notificationsResult.value);
        setNotificationsError("");
      } else {
        setNotificationsError("Unable to load reservation notifications.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load your reservations.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [firebaseUser, userRole]);

  useEffect(() => {
    if (authLoading) return;
    if (!firebaseUser || !profile) {
      router.replace("/login");
      return;
    }
    const timeoutId = window.setTimeout(() => void loadReservations(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [authLoading, firebaseUser, profile, router, loadReservations]);

  const activeCount = reservations.filter((item) => item.status === "active").length;
  const historyCount = reservations.length - activeCount;
  const displayedReservations = useMemo(() => {
    if (filter === "all") return reservations;
    if (filter === "active") return reservations.filter((item) => item.status === "active");
    return reservations.filter((item) => item.status !== "active");
  }, [filter, reservations]);

  const unreadCount = notifications.filter((item) => item.readAt === null).length;
  const visibleNotifications = showReadNotifications ? notifications : notifications.filter((item) => item.readAt === null);

  async function handleMarkNotificationRead(notificationId: string) {
    if (!firebaseUser || markingId !== null) return;
    setMarkingId(notificationId);
    setNotificationsError("");
    try {
      const token = await firebaseUser.getIdToken();
      await markReservationNotificationRead(token, notificationId);
      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notificationId
            ? { ...item, readAt: new Date().toISOString() }
            : item
        )
      );
    } catch (cause) {
      setNotificationsError(
        cause instanceof Error ? cause.message : "Unable to mark notification as read."
      );
    } finally {
      setMarkingId(null);
    }
  }

  async function handleCancel(item: MyReservation) {
    if (cancellingId || savingId || !firebaseUser) return;
    const confirmed = window.confirm(
      `Cancel your reservation for ${item.equipmentName}?\n\n` +
      "This will release the reserved equipment for other members. The cancellation cannot be undone."
    );
    if (!confirmed) return;
    setCancellingId(item.id);
    setError("");
    setSuccess("");
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error("Please sign in again.");
      await cancelReservation(token, item.id);
      setSuccess(`Reservation ${item.id} has been cancelled.`);
      await loadReservations(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to cancel the reservation.");
    } finally {
      setCancellingId(null);
    }
  }

  async function handleSave(date: string, days: number, quantity: number, pickupSlot: PickupSlot) {
    if (!editing || savingId || cancellingId || !firebaseUser) return;
    const targetId = editing.id;
    setSavingId(targetId);
    setError("");
    setSuccess("");
    try {
      const token = await firebaseUser.getIdToken();
      await workerEditReservation(token, {
        reservationId: targetId,
        rentalStartDate: date,
        rentalDays: days,
        quantity,
        pickupSlot,
      });
      setEditing(null);
      await loadReservations(true);
      setSuccess(`Reservation ${targetId} was updated successfully.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update the reservation.");
    } finally {
      setSavingId(null);
    }
  }

  if (authLoading || (!firebaseUser && !profile)) {
    return <main className="min-h-screen bg-emerald-50 p-10 text-center text-slate-600">Checking your account...</main>;
  }

  return (
    <main className="min-h-screen bg-emerald-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-sm font-semibold text-emerald-700 hover:underline">← Back to GreenShare</Link>
        <header className="mt-5 flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-emerald-700">GreenShare Community Tool Library</p>
            <h1 className="mt-2 text-3xl font-bold">My Reservations</h1>
            <p className="mt-2 text-slate-600">Review your equipment bookings, return deadlines and rental history.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={loading || refreshing || cancellingId !== null || savingId !== null}
              onClick={() => void loadReservations(true)}
              className="rounded-xl border border-emerald-700 px-5 py-3 font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50">
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
            <Link href="/borrow" className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800">+ New Reservation</Link>
          </div>
        </header>

        {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</div>}
        {success && <div role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-100 p-4 text-emerald-900">{success}</div>}

        {userRole === "worker" && (
          <section aria-labelledby="reservation-notifications-heading"
            className="mt-8 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="reservation-notifications-heading" className="text-xl font-bold text-slate-900">
                Reservation Notifications
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-900">
                  {unreadCount} unread
                </span>
                <button type="button" onClick={() => setShowReadNotifications((current) => !current)}
                  className="rounded-lg border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
                  {showReadNotifications ? "Hide read notifications" : "Show read history"}
                </button>
              </div>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              New notifications appear here. Read notifications are hidden by default and can be reopened with Show read history.
            </p>
            {notificationsError && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                {notificationsError}
              </p>
            )}
            {loading ? (
              <p className="mt-5 text-sm text-slate-600">Loading notifications...</p>
            ) : visibleNotifications.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-slate-200 p-5 text-sm text-slate-500">
                {notifications.length === 0 ? "No reservation notifications yet." : "You are all caught up — no unread notifications."}
              </p>
            ) : (
              <ul className="mt-5 space-y-3">
                {visibleNotifications.map((notification) => (
                  <li key={notification.id}
                    className={`rounded-xl border p-4 ${
                      notification.readAt === null
                        ? "border-amber-300 bg-amber-50"
                        : "border-slate-200 bg-slate-50"
                    }`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">
                          {notification.type === "reservation_cancelled"
                            ? "Reservation Cancelled"
                            : "Reservation Updated"}
                          {notification.readAt === null && (
                            <span className="ml-2 text-xs font-bold text-amber-800">(New)</span>
                          )}
                        </p>
                        <p className="mt-1 font-medium text-slate-800">{notification.equipmentName}</p>
                        <p className="mt-1 text-sm text-slate-700">{notification.message}</p>
                        {notification.changes.length > 0 && (
                          <ul className="mt-2 list-inside list-disc text-sm text-slate-700">
                            {notification.changes.map((change, index) => (
                              <li key={`${notification.id}-${index}`}>{change}</li>
                            ))}
                          </ul>
                        )}
                        {notification.createdAt && (
                          <p className="mt-2 text-xs text-slate-500">
                            {new Intl.DateTimeFormat("en-GB", {
                              dateStyle: "medium",
                              timeStyle: "short",
                              timeZone: "Europe/London",
                            }).format(new Date(notification.createdAt))}
                          </p>
                        )}
                      </div>
                      {notification.readAt === null ? (
                        <button type="button"
                          disabled={markingId !== null}
                          onClick={() => void handleMarkNotificationRead(notification.id)}
                          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
                          {markingId === notification.id ? "Saving..." : "Mark as Read"}
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-slate-500">Read</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Active reservations</p><p className="mt-2 text-3xl font-bold text-emerald-700">{activeCount}</p></div>
          <div className="rounded-2xl bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">History</p><p className="mt-2 text-3xl font-bold text-slate-700">{historyCount}</p></div>
          <div className="rounded-2xl bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Total reservations</p><p className="mt-2 text-3xl font-bold text-blue-700">{reservations.length}</p></div>
        </div>

        <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-bold">Reservation List</h2>
            <div className="flex flex-wrap gap-2">
              {([ ["active", "Active"], ["history", "History"], ["all", "All"] ] as const).map(([value, label]) => (
                <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${filter === value ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <p className="mt-8 text-slate-600">Loading your reservations...</p>
          ) : displayedReservations.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-10 text-center">
              <p className="font-semibold text-slate-700">No reservations to display.</p>
              <p className="mt-2 text-sm text-slate-500">Your reservations will appear here after confirmation.</p>
            </div>
          ) : (
            <div className="mt-6 grid gap-5 lg:grid-cols-2">
              {displayedReservations.map((item) => (
                <ReservationCard key={item.id} item={item} busy={cancellingId !== null || savingId !== null}
                  onEdit={(reservation) => { setEditing(reservation); setError(""); setSuccess(""); }}
                  onCancel={(reservation) => void handleCancel(reservation)} />
              ))}
            </div>
          )}
        </section>
        <p className="mt-6 text-center text-sm text-slate-500">Editing and cancellation are available before the rental begins and before equipment collection.</p>
      </div>
      {editing && (
        <EditReservationModal key={editing.id} item={editing} saving={savingId !== null} error={error}
          onClose={() => { if (!savingId) setEditing(null); }}
          onSave={handleSave} />
      )}
    </main>
  );
}
