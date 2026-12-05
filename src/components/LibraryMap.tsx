"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { collection, getDocs, query, where } from "firebase/firestore";

import { db } from "@/lib/firebase";
import "leaflet/dist/leaflet.css";

// GREENSHARE — COLLECTION POINTS + MINI MAP
// Direct Leaflet API, no React Leaflet wrapper.
// Map content is based on Firestore; no fictitious locations in code.

interface MapLibrary {
  id: string;
  name: string;
  city: string;
  address: string;
  postcode: string;
  latitude: number;
  longitude: number;
}

interface MapEquipment {
  id: string;
  name: string;
  currentLocationId: string;
  dailyPricePence: number;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function formatGBP(pence: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(pence / 100);
}

function buildPopup(library: MapLibrary, equipment: MapEquipment[]): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.style.minWidth = "210px";
  wrapper.style.maxWidth = "290px";

  const title = document.createElement("strong");
  title.textContent = library.name;
  title.style.fontSize = "15px";
  wrapper.append(title);

  const address = document.createElement("p");
  address.textContent = [library.address, library.city, library.postcode]
    .filter(Boolean)
    .join(", ");
  address.style.margin = "7px 0";
  wrapper.append(address);

  const summary = document.createElement("p");
  summary.textContent = `${equipment.length} approved equipment listing${equipment.length === 1 ? "" : "s"}`;
  summary.style.fontWeight = "600";
  summary.style.margin = "0 0 8px";
  wrapper.append(summary);

  if (equipment.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No approved equipment currently listed here.";
    wrapper.append(empty);
    return wrapper;
  }

  const list = document.createElement("ul");
  list.style.padding = "0";
  list.style.margin = "0";
  list.style.listStyle = "none";
  list.style.maxHeight = "190px";
  list.style.overflowY = "auto";

  for (const item of equipment) {
    const row = document.createElement("li");
    row.style.padding = "8px 0";
    row.style.borderTop = "1px solid #e2e8f0";
    const name = document.createElement("div");
    name.textContent = `${item.name} — ${formatGBP(item.dailyPricePence)}/day`;
    row.append(name);
    const link = document.createElement("a");
    link.href = `/borrow?equipmentId=${encodeURIComponent(item.id)}`;
    link.textContent = "Borrow this equipment";
    link.style.color = "#047857";
    link.style.textDecoration = "underline";
    link.style.fontWeight = "600";
    row.append(link);
    list.append(row);
  }
  wrapper.append(list);
  return wrapper;
}

const FULL_MAP_HASH = "#greenshare-full-map";

function subscribeToMapLocation(listener: () => void) {
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("popstate", listener);
  };
}

function isFullMapOpen() {
  return window.location.hash === FULL_MAP_HASH;
}

function closeFullMap() {
  window.location.hash = "locations";
}

export default function LibraryMap() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markersRef = useRef<Map<string, import("leaflet").Marker>>(new Map());
  const [libraries, setLibraries] = useState<MapLibrary[]>([]);
  const [equipment, setEquipment] = useState<MapEquipment[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // A distinct Leaflet instance is used for fullscreen mode.
  // The URL hash preserves the open view after a browser refresh.
  const expanded = useSyncExternalStore(subscribeToMapLocation, isFullMapOpen, () => false);
  const fullMapContainerRef = useRef<HTMLDivElement>(null);
  const fullMapRef = useRef<import("leaflet").Map | null>(null);
  const fullMarkersRef = useRef<Map<string, import("leaflet").Marker>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const focusLocation = useCallback((id: string) => {
    setSelectedId(id);
    for (const [map, marker] of [
      [mapRef.current, markersRef.current.get(id)],
      [fullMapRef.current, fullMarkersRef.current.get(id)],
    ] as const) {
      if (!map || !marker) continue;
      map.flyTo(marker.getLatLng(), 13, { duration: 0.7 });
      marker.openPopup();
    }
  }, []);

  const showAll = useCallback(() => {
    for (const [map, markerCollection] of [
      [mapRef.current, markersRef.current],
      [fullMapRef.current, fullMarkersRef.current],
    ] as const) {
      if (!map || markerCollection.size === 0) continue;
      const positions = [...markerCollection.values()].map((marker) => marker.getLatLng());
      map.fitBounds(positions.map(({ lat, lng }) => [lat, lng] as [number, number]), {
        padding: [28, 28], maxZoom: 11,
      });
      map.closePopup();
    }
    setSelectedId(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const [libraryDocs, equipmentDocs] = await Promise.all([
          getDocs(query(collection(db, "libraries"), where("active", "==", true))),
          getDocs(query(
            collection(db, "equipment"),
            where("active", "==", true),
            where("approvalStatus", "==", "approved")
          )),
        ]);
        if (cancelled) return;

        const nextLibraries: MapLibrary[] = libraryDocs.docs.flatMap((doc) => {
          const data = doc.data();
          const latitude = data.location?.latitude;
          const longitude = data.location?.longitude;
          if (
            typeof latitude !== "number" || !Number.isFinite(latitude) ||
            typeof longitude !== "number" || !Number.isFinite(longitude) ||
            latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
          ) return [];
          return [{
            id: doc.id,
            name: asText(data.name) || "Collection Point",
            city: asText(data.city),
            address: asText(data.address),
            postcode: asText(data.postcode),
            latitude,
            longitude,
          }];
        });
        nextLibraries.sort((a, b) =>
          a.city.localeCompare(b.city) || a.name.localeCompare(b.name)
        );

        const nextEquipment: MapEquipment[] = equipmentDocs.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            name: asText(data.name) || "Equipment",
            currentLocationId: asText(data.currentLocationId) || asText(data.libraryId),
            dailyPricePence: typeof data.dailyPricePence === "number" &&
              Number.isFinite(data.dailyPricePence) && data.dailyPricePence >= 0
              ? data.dailyPricePence : 0,
          };
        });
        setLibraries(nextLibraries);
        setEquipment(nextEquipment);
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Unable to load collection points.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadData();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (loading || error || !mapContainerRef.current) return;
    let cancelled = false;
    let localMap: import("leaflet").Map | null = null;
    // Capture the marker collection for the lifetime of this effect.
    const markers = markersRef.current;

    async function initialise() {
      const L = await import("leaflet");
      if (cancelled || !mapContainerRef.current) return;

      const map = L.map(mapContainerRef.current, { scrollWheelZoom: false });
      localMap = map;
      mapRef.current = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        maxZoom: 19,
      }).addTo(map);
      map.setView([53.65, -1.75], 8);

      const markerIcon = L.divIcon({
        className: "greenshare-pin",
        html: '<div style="height:34px;width:34px;display:flex;align-items:center;justify-content:center;border-radius:50%;border:3px solid white;background:#047857;color:white;box-shadow:0 2px 9px #0005;font-size:18px">📍</div>',
        iconSize: [34, 34],
        iconAnchor: [17, 34],
        popupAnchor: [0, -31],
      });

      for (const library of libraries) {
        const marker = L.marker([library.latitude, library.longitude], {
          icon: markerIcon,
          title: library.name,
        }).addTo(map);
        marker.bindPopup(
          buildPopup(library, equipment.filter((item) => item.currentLocationId === library.id)),
          { maxWidth: 320 }
        );
        marker.on("click", () => setSelectedId(library.id));
        markers.set(library.id, marker);
      }

      if (libraries.length > 0) {
        map.fitBounds(L.latLngBounds(libraries.map((lib) => [lib.latitude, lib.longitude])), {
          padding: [30, 30], maxZoom: 11,
        });
      }
    }
    void initialise().catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : "Unable to initialise map.");
    });

    return () => {
      cancelled = true;
      localMap?.remove();
      if (mapRef.current === localMap) mapRef.current = null;
      markers.clear();
    };
  }, [loading, error, libraries, equipment]);

  // The fullscreen map has its own DOM container and Leaflet instance.
  // Resizing an existing mini-map into a fixed overlay can leave tiles blank.
  useEffect(() => {
    if (!expanded || loading || error || !fullMapContainerRef.current) return;

    let disposed = false;
    let fullscreenMap: import("leaflet").Map | null = null;
    const fullscreenMarkers = fullMarkersRef.current;
    const resizeHandles: Array<ReturnType<typeof setTimeout>> = [];

    async function initialiseFullMap() {
      const L = await import("leaflet");
      const container = fullMapContainerRef.current;
      if (disposed || !container) return;

      const map = L.map(container, { scrollWheelZoom: true, zoomControl: true });
      fullscreenMap = map;
      fullMapRef.current = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        maxZoom: 19,
      }).addTo(map);
      map.setView([53.65, -1.75], 8);

      const icon = L.divIcon({
        className: "greenshare-pin",
        html: '<div style="height:34px;width:34px;display:flex;align-items:center;justify-content:center;border-radius:50%;border:3px solid white;background:#047857;color:white;box-shadow:0 2px 9px #0005;font-size:18px">📍</div>',
        iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -31],
      });

      for (const library of libraries) {
        const marker = L.marker([library.latitude, library.longitude], {
          icon, title: library.name,
        }).addTo(map);
        marker.bindPopup(
          buildPopup(library, equipment.filter((item) => item.currentLocationId === library.id)),
          { maxWidth: 320 }
        );
        marker.on("click", () => setSelectedId(library.id));
        fullscreenMarkers.set(library.id, marker);
      }

      const selection = selectedId ? fullscreenMarkers.get(selectedId) : null;
      if (selection) {
        map.setView(selection.getLatLng(), 13);
        selection.openPopup();
      } else if (libraries.length > 0) {
        map.fitBounds(L.latLngBounds(libraries.map((lib) => [lib.latitude, lib.longitude])), {
          padding: [48, 48], maxZoom: 11,
        });
      }

      // The modal is already mounted; invalidate AFTER layout has settled.
      for (const delay of [80, 250]) {
        resizeHandles.push(setTimeout(() => {
          if (!disposed) map.invalidateSize({ pan: false });
        }, delay));
      }
    }

    void initialiseFullMap().catch((cause: unknown) => {
      if (!disposed) setError(cause instanceof Error ? cause.message : "Unable to initialise full map.");
    });

    return () => {
      disposed = true;
      resizeHandles.forEach(clearTimeout);
      fullscreenMap?.remove();
      if (fullMapRef.current === fullscreenMap) fullMapRef.current = null;
      fullscreenMarkers.clear();
    };
    // Opening/closing creates or removes a dedicated Leaflet instance.
    // Subsequent selection changes are managed by focusLocation().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded, loading, error, libraries, equipment]);

  useEffect(() => {
    if (!expanded) return;
    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape") closeFullMap();
    }
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [expanded]);

  // Keep the miniature map stable when fullscreen opens and closes.
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    const handle = requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    return () => cancelAnimationFrame(handle);
  }, [expanded]);

  return (
    <section aria-label="GreenShare collection points map" className="w-full">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Explore collection points</h2>
          <p className="mt-1 text-sm text-slate-600">
            Choose a location from the list, or select its marker on the map.
          </p>
        </div>
        <span className="text-sm font-medium text-emerald-800">
          {loading ? "Loading locations..." : `${libraries.length} active locations`}
        </span>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(350px,0.85fr)]">
        <div className="grid content-start gap-3 sm:grid-cols-2" aria-label="Collection point list">
          {libraries.map((library) => {
            const count = equipment.filter((item) => item.currentLocationId === library.id).length;
            return (
              <button
                type="button"
                key={library.id}
                onClick={() => focusLocation(library.id)}
                aria-pressed={selectedId === library.id}
                className={`rounded-xl border p-4 text-left shadow-sm transition hover:border-emerald-400 hover:shadow-md focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                  selectedId === library.id ? "border-emerald-600 bg-emerald-50" : "border-slate-200 bg-white"
                }`}
              >
                <span className="text-xs font-bold uppercase tracking-wide text-emerald-800">{library.city || "Location"}</span>
                <span className="mt-1 block font-bold text-slate-900">{library.name}</span>
                <span className="mt-2 block text-xs text-slate-600">
                  {[library.address, library.postcode].filter(Boolean).join(" · ")}
                </span>
                <span className="mt-3 block text-xs font-semibold text-emerald-800">
                  {count} equipment listing{count === 1 ? "" : "s"} · View on map
                </span>
              </button>
            );
          })}
          {!loading && !error && libraries.length === 0 && (
            <p className="text-sm text-slate-600">No active collection points with valid coordinates were found.</p>
          )}
          {loading && <p role="status" className="text-sm text-slate-600">Loading collection points...</p>}
        </div>

        <div className="min-w-0 self-start overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm lg:sticky lg:top-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-3">
            <div>
              <p className="font-semibold text-slate-900">Collection points map</p>
              <p className="text-xs text-slate-500">{selectedId ? "Selected location" : "Showing all locations"}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={showAll}
                className="rounded-lg border border-emerald-700 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">
                Show all
              </button>
              <button type="button" onClick={() => { window.location.hash = "greenshare-full-map"; }}
                className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                aria-expanded={expanded}>
                Expand map
              </button>
            </div>
          </div>
          <div ref={mapContainerRef}
            className="h-80 w-full sm:h-96"
            role="region" aria-label="Interactive Leaflet mini map of GreenShare collection points" />
          <div className="px-3 py-2 text-xs text-slate-500">
            Demonstration locations are approximate. © OpenStreetMap contributors.
          </div>
        </div>
      </div>
      {expanded && typeof document !== "undefined" && createPortal(
        <div role="dialog" aria-modal="true" aria-label="GreenShare full map"
          className="fixed inset-0 z-1000 flex flex-col bg-white p-3 sm:p-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-3">
            <div>
              <p className="font-semibold text-slate-900">GreenShare full map</p>
              <p className="text-xs text-slate-500">{selectedId ? "Selected location" : "Showing all locations"}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={showAll}
                className="rounded-lg border border-emerald-700 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">
                Show all
              </button>
              <button type="button" onClick={closeFullMap}
                className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
                Close full map
              </button>
            </div>
          </div>
          <div ref={fullMapContainerRef}
            className="min-h-0 w-full flex-1"
            role="region" aria-label="Interactive fullscreen Leaflet map of GreenShare collection points" />
          <div className="px-3 py-2 text-xs text-slate-500">
            Demonstration locations are approximate. © OpenStreetMap contributors.
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
