"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import "leaflet/dist/leaflet.css";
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

type SearchResult = {
  lat: string;
  lon: string;
  display_name: string;
  address?: Record<string, string | undefined>;
};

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
  const [addressQuery, setAddressQuery] = useState("");
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [addressError, setAddressError] = useState("");
  const [postcodeLookupStatus, setPostcodeLookupStatus] = useState("");
  const [lastAddressResult, setLastAddressResult] = useState("");
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const lastSearchAtRef = useRef(0);
  const addressCacheRef = useRef<Map<string, SearchResult>>(new Map());
  const reverseCacheRef = useRef<Map<string, string>>(new Map());
  const reverseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const reverseRequestRef = useRef(0);
  const lastReverseAtRef = useRef(0);

  // Instantiate Leaflet only when the modal is mounted. No React map wrapper.
  useEffect(() => {
    if (!showForm || !mapElementRef.current) return;
    let cancelled = false;
    let localMap: import("leaflet").Map | null = null;

    void import("leaflet").then((L) => {
      if (cancelled || !mapElementRef.current) return;
      const hasCoordinates = form.latitude.trim() !== "" && form.longitude.trim() !== "" &&
        Number.isFinite(Number(form.latitude)) && Number.isFinite(Number(form.longitude));
      const initial: [number, number] = hasCoordinates
        ? [Number(form.latitude), Number(form.longitude)]
        : [53.65, -1.85];
      localMap = L.map(mapElementRef.current, { scrollWheelZoom: true, wheelDebounceTime: 80, wheelPxPerZoomLevel: 90 }).setView(initial, hasCoordinates ? 14 : 7);
      mapRef.current = localMap;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
        maxZoom: 19,
      }).addTo(localMap);
      const pinIcon = L.divIcon({
        className: "",
        html: '<div style="width:20px;height:20px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#047857;border:3px solid white;box-shadow:0 2px 7px #33415580"></div>',
        iconSize: [26, 26],
        iconAnchor: [12, 25],
      });
      const marker = L.marker(initial, { icon: pinIcon, draggable: true, keyboard: true });
      markerRef.current = marker;
      if (hasCoordinates) marker.addTo(localMap);
      const select = (latitude: number, longitude: number) => {
        // The previous postcode must not survive a move to a different location.
        setForm((previous) => ({
          ...previous,
          latitude: latitude.toFixed(6),
          longitude: longitude.toFixed(6),
          postcode: "",
        }));
        setLastAddressResult("");
        setPostcodeLookupStatus("Looking up postcode for selected pin...");
        reverseRequestRef.current += 1;
        const requestId = reverseRequestRef.current;
        if (reverseTimerRef.current) clearTimeout(reverseTimerRef.current);
        reverseAbortRef.current?.abort();
        // Limit reverse-geocoding calls: one request at a time, at least 1.2s apart.
        const delay = Math.max(700, 1200 - (Date.now() - lastReverseAtRef.current));
        reverseTimerRef.current = setTimeout(() => {
          const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
          const cached = reverseCacheRef.current.get(key);
          if (cached !== undefined) {
            setForm((previous) => ({ ...previous, postcode: cached }));
            setPostcodeLookupStatus(cached ? `Postcode: ${cached}` : "No postcode found here. Enter it manually.");
            return;
          }
          const controller = new AbortController();
          reverseAbortRef.current = controller;
          lastReverseAtRef.current = Date.now();
          const url = new URL("https://nominatim.openstreetmap.org/reverse");
          url.searchParams.set("lat", String(latitude));
          url.searchParams.set("lon", String(longitude));
          url.searchParams.set("format", "jsonv2");
          url.searchParams.set("addressdetails", "1");
          url.searchParams.set("zoom", "18");
          void fetch(url, {
            headers: { Accept: "application/json" },
            referrerPolicy: "strict-origin-when-cross-origin",
            signal: controller.signal,
          }).then(async (response) => {
            if (!response.ok) throw new Error(`Reverse lookup unavailable (${response.status}).`);
            const result: unknown = await response.json();
            if (!result || typeof result !== "object" || !("address" in result)) return "";
            const address = (result as { address?: { postcode?: unknown; country_code?: unknown } }).address;
            if (address?.country_code !== "gb") return "";
            return typeof address?.postcode === "string" ? address.postcode.toUpperCase() : "";
          }).then((postcode) => {
            if (requestId !== reverseRequestRef.current || controller.signal.aborted) return;
            reverseCacheRef.current.set(key, postcode);
            setForm((previous) => ({ ...previous, postcode }));
            setPostcodeLookupStatus(postcode ? `Postcode: ${postcode}` : "No postcode found here. Enter it manually.");
          }).catch((cause: unknown) => {
            if (controller.signal.aborted || requestId !== reverseRequestRef.current) return;
            setPostcodeLookupStatus(`Postcode lookup failed: ${getMessage(cause)} Enter it manually.`);
          });
        }, delay);
      };
      localMap.on("click", (event: import("leaflet").LeafletMouseEvent) => {
        marker.setLatLng(event.latlng).addTo(localMap!);
        select(event.latlng.lat, event.latlng.lng);
      });
      marker.on("dragend", () => {
        const point = marker.getLatLng();
        select(point.lat, point.lng);
      });
      window.requestAnimationFrame(() => localMap?.invalidateSize());
    }).catch(() => {
      if (!cancelled) setAddressError("The map could not be loaded. You can still enter coordinates manually.");
    });
    return () => {
      cancelled = true;
      reverseRequestRef.current += 1;
      if (reverseTimerRef.current) clearTimeout(reverseTimerRef.current);
      reverseAbortRef.current?.abort();
      mapRef.current = null;
      markerRef.current = null;
      localMap?.remove();
    };
    // Initial coordinates are read at opening; later changes sync through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showForm]);

  // Keep the map marker in sync when coordinates are edited manually or searched.
  useEffect(() => {
    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    if (!form.latitude.trim() || !form.longitude.trim() ||
      !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return;
    const map = mapRef.current;
    const marker = markerRef.current;
    if (map && marker) {
      marker.setLatLng([latitude, longitude]).addTo(map);
    }
  }, [form.latitude, form.longitude]);

  async function findAddress() {
    const value = addressQuery.trim();
    if (value.length < 3 || searchingAddress) {
      if (value.length < 3) setAddressError("Enter at least 3 characters of an address or postcode.");
      return;
    }
    setAddressError("");
    setLastAddressResult("");
    const key = value.toLowerCase();
    try {
      setSearchingAddress(true);
      let result = addressCacheRef.current.get(key);
      if (!result) {
        // Explicit search only: no autocomplete or bulk queries.
        if (Date.now() - lastSearchAtRef.current < 1500) {
          throw new Error("Please wait a moment before searching again.");
        }
        lastSearchAtRef.current = Date.now();
        const url = new URL("https://nominatim.openstreetmap.org/search");
        url.searchParams.set("q", value);
        url.searchParams.set("format", "jsonv2");
        url.searchParams.set("addressdetails", "1");
        url.searchParams.set("countrycodes", "gb");
        url.searchParams.set("limit", "1");
        const response = await fetch(url, {
          headers: { Accept: "application/json" },
          referrerPolicy: "strict-origin-when-cross-origin",
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error(`Address search unavailable (${response.status}). Try setting the pin manually.`);
        const data: unknown = await response.json();
        if (!Array.isArray(data) || data.length === 0) throw new Error("No UK address matched. Try a full postcode or select a point on the map.");
        result = data[0] as SearchResult;
        addressCacheRef.current.set(key, result);
      }
      const latitude = Number(result.lat);
      const longitude = Number(result.lon);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        throw new Error("The address search returned invalid coordinates.");
      }
      reverseRequestRef.current += 1;
      if (reverseTimerRef.current) clearTimeout(reverseTimerRef.current);
      reverseAbortRef.current?.abort();
      setPostcodeLookupStatus("");
      setForm((previous) => ({
        ...previous,
        latitude: latitude.toFixed(6),
        longitude: longitude.toFixed(6),
        city: previous.city || result.address?.city || result.address?.town || result.address?.village || "",
        postcode: (result.address?.postcode || "").toUpperCase(),
        address: previous.address || [result.address?.road, result.address?.house_number].filter(Boolean).join(" ") || "",
      }));
      const map = mapRef.current;
      const marker = markerRef.current;
      if (map && marker) {
        marker.setLatLng([latitude, longitude]).addTo(map);
        map.setView([latitude, longitude], 16);
      }
      setLastAddressResult(result.display_name);
    } catch (cause) {
      setAddressError(getMessage(cause));
    } finally {
      setSearchingAddress(false);
    }
  }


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
    setAddressQuery("");
    setAddressError("");
    setLastAddressResult("");
    setPostcodeLookupStatus("");
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function beginEdit(point: AdminLibrary) {
    if (!point.active) return;
    setEditingId(point.id);
    setForm(asForm(point));
    setAddressQuery([point.address, point.postcode, point.city].filter(Boolean).join(", "));
    setAddressError("");
    setLastAddressResult("");
    setPostcodeLookupStatus("");
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function updateField(key: keyof FormValues, value: string) {
    if (key === "postcode") {
      // Manual postcode corrections take priority over an in-flight reverse lookup.
      reverseRequestRef.current += 1;
      if (reverseTimerRef.current) clearTimeout(reverseTimerRef.current);
      reverseAbortRef.current?.abort();
      setPostcodeLookupStatus("");
    }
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
        <Link href="/" className="text-sm font-semibold text-emerald-700 hover:underline">← Back to Dashboard</Link>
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
              className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-5 shadow-2xl sm:p-7"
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
              <div className="space-y-3 sm:col-span-2">
                <label htmlFor="admin-point-address-lookup" className="block text-sm font-semibold text-slate-700">
                  Find a UK address or postcode
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="admin-point-address-lookup"
                    type="search"
                    value={addressQuery}
                    onChange={(event) => setAddressQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void findAddress();
                      }
                    }}
                    placeholder="e.g. LS1 4DY or Leeds Town Hall"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 p-3 font-normal outline-emerald-600"
                  />
                  <button type="button" onClick={() => void findAddress()} disabled={searchingAddress || busy}
                    className="rounded-lg border border-emerald-700 px-5 py-3 text-sm font-semibold text-emerald-800 disabled:opacity-50">
                    {searchingAddress ? "Searching..." : "Find address"}
                  </button>
                </div>
                {addressError && <p role="alert" className="text-sm text-red-700">{addressError}</p>}
                {lastAddressResult && <p role="status" className="text-xs text-emerald-800">Found: {lastAddressResult}. Move the pin if needed.</p>}
                {postcodeLookupStatus && <p role="status" className="text-xs text-emerald-800">{postcodeLookupStatus}</p>}
                <div ref={mapElementRef} aria-label="Collection point location picker map" className="h-64 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-72" />
                <p className="text-xs text-slate-500">
                  Click the map or drag the green pin to set the location and look up its postcode. Scroll over the map to zoom in or out. Use the address search to centre the map.
                  Map data © OpenStreetMap contributors. Address lookup © OpenStreetMap contributors (Nominatim).
                </p>
              </div>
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
