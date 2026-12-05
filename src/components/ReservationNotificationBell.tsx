"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import {
  getReservationNotifications,
  markReservationNotificationRead,
  type ReservationNotification,
} from "@/actions/reservation-notifications";

// GREENSHARE — WORKER RESERVATION NOTIFICATION BELL
// Authenticated worker only; the Server Actions enforce ownership.
// The list loads at sign-in and is refreshed when the panel is opened,
// when the window regains focus, and every 60 seconds while visible.

function displayTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/London",
  }).format(date);
}

export default function ReservationNotificationBell() {
  const { firebaseUser, profile } = useAuth();
  const workerUid = profile?.role === "worker" ? firebaseUser?.uid : undefined;

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<ReservationNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [markingId, setMarkingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);

  useEffect(() => {
    if (!workerUid || !firebaseUser) return;
    let alive = true;
    const activeRequestRef = requestId;

    async function refresh() {
      const currentRequest = ++activeRequestRef.current;
      try {
        const token = await firebaseUser!.getIdToken();
        const items = await getReservationNotifications(token);
        if (alive && currentRequest === activeRequestRef.current) {
          setNotifications(items);
          setError("");
        }
      } catch {
        if (alive && currentRequest === activeRequestRef.current) {
          setError("Could not load notifications. Please try again.");
        }
      } finally {
        if (alive && currentRequest === activeRequestRef.current) setLoading(false);
      }
    }

    // Run on sign-in, when returning to the browser, and periodically.
    void refresh();
    const onFocus = () => { if (document.visibilityState === "visible") void refresh(); };
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60000);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      alive = false;
      ++activeRequestRef.current;
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [firebaseUser, workerUid]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  if (!workerUid || !firebaseUser) return null;

  const unread = notifications.filter((item) => item.readAt === null).length;

  async function refreshNotifications() {
    if (!firebaseUser) return;
    const currentRequest = ++requestId.current;
    setLoading(true);
    try {
      const token = await firebaseUser.getIdToken();
      const items = await getReservationNotifications(token);
      if (currentRequest === requestId.current) {
        setNotifications(items);
        setError("");
      }
    } catch {
      if (currentRequest === requestId.current) {
        setError("Could not load notifications. Please try again.");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  async function markRead(notificationId: string) {
    if (!firebaseUser || markingId) return;
    setMarkingId(notificationId);
    setError("");
    try {
      const token = await firebaseUser.getIdToken();
      await markReservationNotificationRead(token, notificationId);
      setNotifications((previous) => previous.map((item) =>
        item.id === notificationId ? { ...item, readAt: new Date().toISOString() } : item
      ));
    } catch {
      setError("Could not mark this notification as read.");
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={`Reservation notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        aria-controls="greenshare-notifications-panel"
        title="Reservation notifications"
        onClick={() => {
          const willOpen = !open;
          setOpen(willOpen);
          if (willOpen) void refreshNotifications();
        }}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl text-emerald-900 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4.75 min-w-4.75 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white" aria-hidden="true">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="greenshare-notifications-panel"
          role="region"
          aria-label="Reservation notifications"
          className="absolute right-0 top-full z-70 mt-3 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-emerald-100 bg-white text-left shadow-2xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div>
              <p className="font-bold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">{unread} unread</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications" className="rounded-lg px-2 py-1 text-lg text-slate-500 hover:bg-slate-100">×</button>
          </div>
          {error && <p role="alert" className="mx-3 mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
          <div className="max-h-[min(65vh,420px)] overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">Loading notifications...</p>
            ) : notifications.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No reservation notifications yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((item) => (
                  <li key={item.id} className={`px-4 py-3 ${item.readAt === null ? "bg-amber-50" : "bg-white"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {item.type === "reservation_cancelled" ? "Reservation Cancelled" : "Reservation Updated"}
                      </p>
                      {item.readAt === null && <span className="shrink-0 rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">New</span>}
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-800">{item.equipmentName}</p>
                    <p className="mt-1 text-xs text-slate-600">{item.message}</p>
                    {item.changes.length > 0 && (
                      <ul className="mt-2 list-inside list-disc text-xs text-slate-700">
                        {item.changes.map((change, i) => <li key={i}>{change}</li>)}
                      </ul>
                    )}
                    {displayTime(item.createdAt) && <p className="mt-2 text-[11px] text-slate-500">{displayTime(item.createdAt)}</p>}
                    {item.readAt === null && (
                      <button type="button" disabled={markingId !== null} onClick={() => void markRead(item.id)} className="mt-2 rounded-lg border border-emerald-700 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">
                        {markingId === item.id ? "Saving..." : "Mark as Read"}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
            <button type="button" disabled={loading} onClick={() => void refreshNotifications()} className="text-xs font-semibold text-emerald-800 hover:underline disabled:opacity-50">
              {loading ? "Refreshing..." : "Refresh"}
            </button>
            <Link href="/my-reservations" onClick={() => setOpen(false)} className="text-xs font-semibold text-emerald-800 hover:underline">My Reservations</Link>
          </div>
        </div>
      )}
    </div>
  );
}
