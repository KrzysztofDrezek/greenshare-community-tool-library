"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import {
  archiveAdminLibrary,
  createAdminLibrary,
  getAdminLibraries,
  updateAdminLibrary,
  type AdminLibrary,
  type LibraryInput,
} from "@/actions/admin-libraries";

// GreenShare — administrative collection point management.
// All writes require explicit confirmation and server-side admin checks.

type FormValues = {
  name: string;
  city: string;
  address: string;
  postcode: string;
  latitude: string;
  longitude: string;
};

const EMPTY_FORM: FormValues = {
  name: "",
  city: "",
  address: "",
  postcode: "",
  latitude: "",
  longitude: "",
};

function getMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : "An unexpected error occurred.";
}

function asForm(point: AdminLibrary): FormValues {
  return {
    name: point.name,
    city: point.city,
    address: point.address,
    postcode: point.postcode,
    latitude: String(point.latitude),
    longitude: String(point.longitude),
  };
}

function parseForm(form: FormValues): LibraryInput {
  const latitude = Number(form.latitude);
  const longitude = Number(form.longitude);

  if (
    !form.latitude.trim() ||
    !form.longitude.trim() ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 || latitude > 90 ||
    longitude < -180 || longitude > 180
  ) {
    throw new Error("Enter valid latitude (-90 to 90) and longitude (-180 to 180).");
  }

  return {
    name: form.name.trim(),
    city: form.city.trim(),
    address: form.address.trim(),
    postcode: form.postcode.trim().toUpperCase(),
    latitude,
    longitude,
  };
}

export default function AdminLibrariesPage() {
  const { loading: authLoading, isAuthenticated, isAdmin } = useAuth();
  const [libraries, setLibraries] = useState<AdminLibrary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);

  // Close the dialog with Escape. Keep it open while a write is in progress.
  useEffect(() => {
    if (!showForm) return;

    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        setShowForm(false);
        setEditingId(null);
      }
    }

    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [showForm, busy]);

  // Initial read: no synchronous state updates inside an effect.
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || !isAdmin) return;

    let cancelled = false;
    const user = auth.currentUser;

    if (!user) return;

    void user.getIdToken()
      .then((token) => getAdminLibraries(token))
      .then((data) => {
        if (!cancelled) {
          setLibraries(data);
          setError("");
          setLoading(false);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(getMessage(cause));
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [authLoading, isAuthenticated, isAdmin]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return libraries.filter((item) =>
      (includeArchived || item.active) &&
      [item.id, item.name, item.city, item.address, item.postcode]
        .some((value) => value.toLowerCase().includes(term))
    );
  }, [libraries, search, includeArchived]);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again.");
      setLibraries(await getAdminLibraries(await user.getIdToken()));
    } catch (cause) {
      setError(getMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  function beginCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function beginEdit(point: AdminLibrary) {
    if (!point.active) return;
    setEditingId(point.id);
    setForm(asForm(point));
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function updateField(key: keyof FormValues, value: string) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    let input: LibraryInput;
    try {
      input = parseForm(form);
    } catch (cause) {
      setError(getMessage(cause));
      return;
    }

    const message = editingId
      ? `Save changes to "${form.name}"?`
      : `Create a new collection point "${form.name}"?`;
    if (!window.confirm(message)) return;

    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again.");
      const token = await user.getIdToken();
      if (editingId) {
        await updateAdminLibrary(token, editingId, input);
      } else {
        await createAdminLibrary(token, input);
      }
      setLibraries(await getAdminLibraries(token));
      setSuccess(editingId ? "Collection point updated." : "Collection point created.");
      setEditingId(null);
      setShowForm(false);
      setForm({ ...EMPTY_FORM });
    } catch (cause) {
      setError(getMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function archive(point: AdminLibrary) {
    if (busy || !point.active) return;
    if (!window.confirm(
      `Archive "${point.name}"?\n\nThis removes it from active collection points. The operation is blocked if active equipment or reservations still refer to it. Reservation history will be retained.`
    )) return;

    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again.");
      const token = await user.getIdToken();
      await archiveAdminLibrary(token, point.id);
      setLibraries(await getAdminLibraries(token));
      setSuccess(`"${point.name}" has been archived.`);
      if (editingId === point.id) {
        setEditingId(null);
        setShowForm(false);
      }
    } catch (cause) {
      setError(getMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) {
    return <main className="min-h-screen bg-slate-50 p-8 text-slate-700">Checking session...</main>;
  }
  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 text-slate-900">
        <h1 className="text-2xl font-bold">Sign in required</h1>
        <Link className="mt-4 inline-block font-semibold text-emerald-700 underline" href="/login">Sign in</Link>
      </main>
    );
  }
  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 text-slate-900">
        <h1 className="text-2xl font-bold">Access denied</h1>
        <p className="mt-3 text-slate-600">Administrator access is required.</p>
        <Link className="mt-4 inline-block text-emerald-700 underline" href="/">Back to GreenShare</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-7">
        <Link href="/my-account" className="text-sm font-semibold text-emerald-700 hover:underline">← Back to My Account</Link>
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">GreenShare administration</p>
            <h1 className="mt-2 text-3xl font-bold">Library Management</h1>
            <p className="mt-2 text-slate-600">Create, update and archive collection points.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => void refresh()} disabled={busy || loading} className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50">Refresh</button>
            <button type="button" onClick={beginCreate} disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">+ Add Collection Point</button>
          </div>
        </header>

        {!showForm && error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
        {success && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{success}</div>}

        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="collection-point-dialog-title"
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-5 shadow-2xl sm:p-7"
            >
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="collection-point-dialog-title" className="text-xl font-bold">{editingId ? "Edit Collection Point" : "New Collection Point"}</h2>
              <button type="button" disabled={busy} onClick={() => { setShowForm(false); setEditingId(null); }} className="text-sm font-semibold text-slate-600 hover:underline">Close</button>
            </div>
            {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
            <form onSubmit={(event) => void save(event)} className="grid gap-4 sm:grid-cols-2">
              {([
                ["name", "Collection point name", 100],
                ["city", "City", 80],
                ["address", "Address", 180],
                ["postcode", "Postcode", 15],
              ] as const).map(([field, title, maxLength]) => (
                <label key={field} className="block text-sm font-semibold text-slate-700">
                  {title}
                  <input required minLength={2} maxLength={maxLength} value={form[field]} onChange={(event) => updateField(field, event.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 p-3 font-normal outline-emerald-600" />
                </label>
              ))}
              <label className="block text-sm font-semibold text-slate-700">
                Latitude
                <input required type="number" step="any" min={-90} max={90} value={form.latitude} onChange={(event) => updateField("latitude", event.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 p-3 font-normal outline-emerald-600" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Longitude
                <input required type="number" step="any" min={-180} max={180} value={form.longitude} onChange={(event) => updateField("longitude", event.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 p-3 font-normal outline-emerald-600" />
              </label>
              <p className="text-xs text-slate-500 sm:col-span-2">Coordinates are stored as a Firestore GeoPoint. Use an approximate location for fictional academic-demo branches.</p>
              <div className="flex gap-3 sm:col-span-2">
                <button type="submit" disabled={busy} className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Saving..." : editingId ? "Save Changes" : "Create Collection Point"}</button>
                <button type="button" disabled={busy} onClick={() => { setShowForm(false); setEditingId(null); }} className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 disabled:opacity-50">Cancel</button>
              </div>
            </form>
            </section>
          </div>
        )}

        <section className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">Collection Points</h2>
              <p className="mt-1 text-sm text-slate-500">{libraries.filter((point) => point.active).length} active · {libraries.filter((point) => !point.active).length} archived</p>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={includeArchived} onChange={(event) => setIncludeArchived(event.target.checked)} className="h-4 w-4 accent-emerald-700" />
              Show archived
            </label>
          </div>
          <label className="mt-5 block text-sm font-semibold text-slate-700">
            Search collection points
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, city, address, postcode or ID" className="mt-2 block w-full rounded-lg border border-slate-300 px-4 py-3 font-normal outline-emerald-600" />
          </label>
          {loading ? <p role="status" className="mt-7 text-slate-600">Loading collection points...</p> : (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {filtered.map((point) => (
                <article key={point.id} className="rounded-xl border border-slate-200 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">{point.city} · {point.id}</p>
                      <h3 className="mt-2 text-lg font-bold">{point.name}</h3>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${point.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{point.active ? "Active" : "Archived"}</span>
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{point.address}</p>
                  <p className="mt-1 text-sm font-semibold">{point.postcode}</p>
                  <p className="mt-2 text-xs text-slate-500">Coordinates: {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</p>
                  {point.active && (
                    <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                      <button type="button" disabled={busy} onClick={() => beginEdit(point)} className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50">Edit</button>
                      <button type="button" disabled={busy} onClick={() => void archive(point)} className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Archive</button>
                    </div>
                  )}
                </article>
              ))}
              {filtered.length === 0 && <p className="text-sm text-slate-500">No collection points match the selected filters.</p>}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
