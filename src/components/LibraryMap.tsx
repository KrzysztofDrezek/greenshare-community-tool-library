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

type TravelMode = "walking" | "driving";
interface RouteResult {
  mode: TravelMode;
  distanceMiles: number;
  durationMinutes: number;
  path: [number, number][];
  steps: Array<{
    instruction: string;
    road: string;
    distanceMiles: number;
    durationMinutes: number;
  }>;
}
interface Coordinates { latitude: number; longitude: number }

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

type PickupAvailability = { morning: number; afternoon: number };
type ItemAvailability = Record<string, PickupAvailability>;
type MapAvailability = Record<string, ItemAvailability>;

const ASSESSMENT_DATES = ["2027-02-01", "2027-02-02", "2027-02-03"] as const;

function parseMapAvailability(payload: unknown): MapAvailability {
  if (!payload || typeof payload !== "object" || !("availability" in payload)) {
    throw new Error("Map availability response is missing.");
  }
  const response = payload as { dates?: unknown; availability?: unknown };
  const responseDates = response.dates;
  if (!Array.isArray(responseDates) ||
      ASSESSMENT_DATES.some((date) => !responseDates.includes(date)) ||
      !response.availability || typeof response.availability !== "object" ||
      Array.isArray(response.availability)) {
    throw new Error("Map availability response has an unexpected format.");
  }
  const results: MapAvailability = {};
  for (const [equipmentId, unknownDates] of Object.entries(response.availability)) {
    if (!unknownDates || typeof unknownDates !== "object" || Array.isArray(unknownDates)) {
      throw new Error("Invalid equipment availability record.");
    }
    const records = unknownDates as Record<string, unknown>;
    const slots: ItemAvailability = {};
    for (const date of ASSESSMENT_DATES) {
      const raw = records[date];
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("Incomplete equipment availability for " + date + ".");
      }
      const slot = raw as Record<string, unknown>;
      if (typeof slot.morning !== "number" || !Number.isSafeInteger(slot.morning) || slot.morning < 0 ||
          typeof slot.afternoon !== "number" || !Number.isSafeInteger(slot.afternoon) || slot.afternoon < 0) {
        throw new Error("Invalid pickup slot quantity.");
      }
      slots[date] = { morning: slot.morning, afternoon: slot.afternoon };
    }
    results[equipmentId] = slots;
  }
  return results;
}

function popupText(value: string, weight = "normal"): HTMLParagraphElement {
  const element = document.createElement("p");
  element.textContent = value;
  element.style.margin = "5px 0";
  element.style.fontWeight = weight;
  return element;
}

function buildPopup(
  library: MapLibrary,
  equipment: MapEquipment[],
  availability: MapAvailability | null,
  availabilityError: string,
  compact = false,
): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.style.minWidth = "250px";
  wrapper.style.maxWidth = "340px";
  wrapper.style.fontFamily = "inherit";

  const title = document.createElement("strong");
  title.textContent = library.name;
  title.style.fontSize = "15px";
  wrapper.append(title);
  wrapper.append(popupText([library.address, library.city, library.postcode]
    .filter(Boolean).join(", ")));

  const summary = popupText(
    `${equipment.length} approved equipment listing${equipment.length === 1 ? "" : "s"}`,
    "600",
  );
  wrapper.append(summary);

  if (equipment.length === 0) {
    wrapper.append(popupText("No approved equipment currently listed here."));
    return wrapper;
  }

  const list = document.createElement("div");
  // Keep the popup shorter than the mini map; longer lists scroll independently.
  list.style.maxHeight = compact ? "118px" : "min(320px, 48vh)";
  list.style.overflowY = "auto";
  list.style.overscrollBehavior = "contain";
  list.style.paddingRight = "4px";
  list.setAttribute("aria-label", "Equipment at this collection point");
  list.tabIndex = 0;
  // Wheel scrolling over the listing must scroll the list, not zoom the map.
  list.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });
  list.style.display = "grid";
  list.style.gap = "5px";

  const details = document.createElement("div");
  details.style.display = "none";
  details.style.maxHeight = compact ? "145px" : "min(360px, 52vh)";
  details.style.overflowY = "auto";
  details.style.overscrollBehavior = "contain";
  details.style.paddingRight = "4px";
  details.tabIndex = 0;
  details.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });

  const backButton = document.createElement("button");
  backButton.type = "button";
  backButton.textContent = "← Back to equipment";
  backButton.style.color = "#047857";
  backButton.style.fontWeight = "700";
  backButton.style.marginBottom = "8px";
  backButton.addEventListener("click", () => {
    details.style.display = "none";
    list.style.display = "grid";
    backButton.style.display = "none";
    summary.style.display = "block";
    wrapper.dispatchEvent(new CustomEvent("greenshare-popup-resize", { bubbles: true }));
  });
  backButton.style.display = "none";
  wrapper.append(backButton, list, details);

  function showDetails(item: MapEquipment) {
    details.replaceChildren();
    const heading = document.createElement("strong");
    heading.textContent = item.name;
    heading.style.fontSize = "14px";
    details.append(heading, popupText(`${formatGBP(item.dailyPricePence)} / day`));
    details.append(popupText("Maximum units for a new one-day rental, by pickup slot."));

    const slots = availability?.[item.id];
    if (availabilityError || !availability || !slots) {
      const message = popupText(availabilityError ||
        "Verified availability is not available for this item. Please check the booking page.");
      message.style.color = "#b91c1c";
      details.append(message);
    } else {
      const table = document.createElement("table");
      table.style.width = "100%";
      table.style.borderCollapse = "collapse";
      table.style.margin = "8px 0";
      const header = document.createElement("tr");
      for (const label of ["Date", "Morning 09:00", "Afternoon 17:00"]) {
        const th = document.createElement("th");
        th.textContent = label;
        th.style.fontSize = "11px";
        th.style.padding = "7px 4px";
        th.style.textAlign = "left";
        th.style.borderBottom = "1px solid #cbd5e1";
        header.append(th);
      }
      table.append(header);
      const dateLabels: Record<string, string> = {
        "2027-02-01": "1 Feb", "2027-02-02": "2 Feb", "2027-02-03": "3 Feb",
      };
      for (const date of ASSESSMENT_DATES) {
        const row = document.createElement("tr");
        for (const value of [dateLabels[date], slots[date].morning, slots[date].afternoon]) {
          const cell = document.createElement("td");
          cell.style.padding = "8px 4px";
          cell.style.fontSize = "12px";
          cell.style.borderBottom = "1px solid #e2e8f0";
          if (typeof value === "number") {
            cell.textContent = value === 0 ? "Unavailable" : `${value} available`;
            cell.style.color = value === 0 ? "#b91c1c" : "#047857";
            cell.style.fontWeight = "700";
          } else {
            cell.textContent = value;
          }
          row.append(cell);
        }
        table.append(row);
      }
      details.append(table);
    }

    const borrowLink = document.createElement("a");
    borrowLink.href = `/borrow?equipmentId=${encodeURIComponent(item.id)}`;
    borrowLink.textContent = "Borrow this equipment";
    borrowLink.style.display = "inline-block";
    borrowLink.style.padding = "8px 12px";
    borrowLink.style.background = "#047857";
    borrowLink.style.color = "white";
    borrowLink.style.borderRadius = "7px";
    borrowLink.style.fontWeight = "700";
    details.append(borrowLink);
    list.style.display = "none";
    details.style.display = "block";
    backButton.style.display = "block";
    summary.style.display = "none";
    wrapper.dispatchEvent(new CustomEvent("greenshare-popup-resize", { bubbles: true }));
  }

  for (const item of equipment) {
    const button = document.createElement("button");
    button.type = "button";
    button.style.display = "block";
    button.style.width = "100%";
    button.style.textAlign = "left";
    button.style.border = "1px solid #e2e8f0";
    button.style.borderRadius = "7px";
    button.style.padding = "8px";
    button.style.background = "#f8fafc";
    button.style.cursor = "pointer";
    const productName = document.createElement("strong");
    productName.textContent = item.name;
    productName.style.display = "block";
    const price = document.createElement("span");
    price.textContent = `${formatGBP(item.dailyPricePence)}/day · View availability →`;
    price.style.color = "#047857";
    price.style.fontSize = "12px";
    button.append(productName, price);
    button.addEventListener("click", () => showDetails(item));
    // Open details only after explicit click (keyboard and touch also supported).
    list.append(button);
  }
  return wrapper;
}


function addRouteToMap(
  L: typeof import("leaflet"),
  map: import("leaflet").Map,
  route: RouteResult,
): import("leaflet").LayerGroup {
  const layer = L.layerGroup().addTo(map);
  const path = route.path.map(([lat, lng]) => [lat, lng] as [number, number]);
  L.polyline(path, { color: "#047857", weight: 5, opacity: 0.9 }).addTo(layer);
  L.circleMarker(path[0], {
    radius: 8, color: "#1d4ed8", fillColor: "#3b82f6", fillOpacity: 1, weight: 2,
  }).bindTooltip("Your location").addTo(layer);
  map.fitBounds(L.latLngBounds(path), { padding: [42, 42], maxZoom: 15 });
  return layer;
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
  const [availability, setAvailability] = useState<MapAvailability | null>(null);
  const [availabilityError, setAvailabilityError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // A distinct Leaflet instance is used for fullscreen mode.
  // The URL hash preserves the open view after a browser refresh.
  const expanded = useSyncExternalStore(subscribeToMapLocation, isFullMapOpen, () => false);
  const fullMapContainerRef = useRef<HTMLDivElement>(null);
  const fullMapRef = useRef<import("leaflet").Map | null>(null);
  const fullMarkersRef = useRef<Map<string, import("leaflet").Marker>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [travelMode, setTravelMode] = useState<TravelMode>("driving");
  const [origin, setOrigin] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [routing, setRouting] = useState(false);
  const [routeError, setRouteError] = useState("");
  const [route, setRoute] = useState<RouteResult | null>(null);
  const routeRef = useRef<RouteResult | null>(null);
  const routeLayersRef = useRef<{
    mini: import("leaflet").LayerGroup | null;
    full: import("leaflet").LayerGroup | null;
  }>({ mini: null, full: null });
  const routeRequestRef = useRef(0);

  function locateUser() {
    if (!("geolocation" in navigator)) {
      setRouteError("Your browser does not support location services.");
      return;
    }
    setRouteError("");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        clearRoute();
        setOrigin({ latitude: coords.latitude, longitude: coords.longitude });
        setLocating(false);
      },
      () => {
        setRouteError("Location could not be obtained. Check browser location permission and try again.");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
    );
  }

  async function calculateRoute() {
    if (!selectedId || !origin) {
      setRouteError("Select a collection point and allow location access first.");
      return;
    }
    const destination = libraries.find((point) => point.id === selectedId);
    if (!destination) {
      setRouteError("Selected collection point is unavailable.");
      return;
    }
    const requestId = ++routeRequestRef.current;
    setRouting(true);
    setRouteError("");
    setRoute(null);
    routeRef.current = null;
    try {
      const response = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: travelMode,
          origin,
          destination: {
            latitude: destination.latitude,
            longitude: destination.longitude,
          },
        }),
      });
      const data: unknown = await response.json();
      if (requestId !== routeRequestRef.current) return;
      if (!response.ok) {
        const message = data && typeof data === "object" && "error" in data &&
          typeof data.error === "string" ? data.error : "Route calculation failed.";
        throw new Error(message);
      }
      if (!data || typeof data !== "object") throw new Error("Invalid route response.");
      const candidate = data as Partial<RouteResult>;
      if (!Array.isArray(candidate.path) || candidate.path.length < 2 ||
          !candidate.path.every((point) => Array.isArray(point) && point.length === 2 &&
            point.every((value) => typeof value === "number" && Number.isFinite(value))) ||
          typeof candidate.distanceMiles !== "number" ||
          typeof candidate.durationMinutes !== "number" ||
          !Array.isArray(candidate.steps) ||
          (candidate.mode !== "walking" && candidate.mode !== "driving")) {
        throw new Error("Incomplete route response.");
      }
      const result = candidate as RouteResult;
      routeRef.current = result;
      setRoute(result);
      window.location.hash = "greenshare-full-map";
    } catch (cause) {
      if (requestId === routeRequestRef.current)
        setRouteError(cause instanceof Error ? cause.message : "Route calculation failed.");
    } finally {
      if (requestId === routeRequestRef.current) setRouting(false);
    }
  }

  function clearRoute() {
    routeRequestRef.current += 1;
    routeRef.current = null;
    setRoute(null);
    setRouteError("");
    setRouting(false);
  }


  const focusLocation = useCallback((id: string) => {
    routeRequestRef.current += 1;
    routeRef.current = null;
    setRoute(null);
    setRouting(false);
    setRouteError("");
    setSelectedId(id);
    for (const [map, marker] of [
      [mapRef.current, markersRef.current.get(id)],
      [fullMapRef.current, fullMarkersRef.current.get(id)],
    ] as const) {
      if (!map || !marker) continue;
      // Centre BEFORE opening: Leaflet autoPan then fits the entire popup.
      map.setView(marker.getLatLng(), 13, { animate: false });
      marker.openPopup();
      marker.getPopup()?.update();
    }
  }, []);

  const showAll = useCallback(() => {
    routeRequestRef.current += 1;
    routeRef.current = null;
    setRoute(null);
    setRouting(false);
    setRouteError("");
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
        const [libraryDocs, equipmentDocs, availabilityResult] = await Promise.all([
          getDocs(query(collection(db, "libraries"), where("active", "==", true))),
          getDocs(query(
            collection(db, "equipment"),
            where("active", "==", true),
            where("approvalStatus", "==", "approved")
          )),
          fetch("/api/map-availability", { cache: "no-store" }),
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
        if (!availabilityResult.ok) {
          setAvailabilityError("Verified slot availability could not be loaded.");
        } else {
          try {
            setAvailability(parseMapAvailability(await availabilityResult.json()));
          } catch (cause) {
            setAvailabilityError(cause instanceof Error ? cause.message : "Availability data is invalid.");
          }
        }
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
    const routeLayers = routeLayersRef.current;

    async function initialise() {
      const L = await import("leaflet");
      if (cancelled || !mapContainerRef.current) return;

      const map = L.map(mapContainerRef.current, { scrollWheelZoom: true });
      map.getContainer().addEventListener("greenshare-popup-resize", () => {
        map.eachLayer((layer) => { if (layer instanceof L.Popup) layer.update(); });
      });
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
          buildPopup(library, equipment.filter((item) => item.currentLocationId === library.id), availability, availabilityError, true),
          { maxWidth: 320, autoPan: true, autoPanPaddingTopLeft: [12, 12], autoPanPaddingBottomRight: [12, 12] }
        );
        marker.on("click", () => focusLocation(library.id));
        markers.set(library.id, marker);
      }

      if (libraries.length > 0) {
        map.fitBounds(L.latLngBounds(libraries.map((lib) => [lib.latitude, lib.longitude])), {
          padding: [30, 30], maxZoom: 11,
        });
      }

      if (routeRef.current) {
        routeLayersRef.current.mini = addRouteToMap(L, map, routeRef.current);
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
      routeLayers.mini = null;
    };
  }, [loading, error, libraries, equipment, availability, availabilityError, focusLocation]);

  // The fullscreen map has its own DOM container and Leaflet instance.
  // Resizing an existing mini-map into a fixed overlay can leave tiles blank.
  useEffect(() => {
    if (!expanded || loading || error || !fullMapContainerRef.current) return;

    let disposed = false;
    let fullscreenMap: import("leaflet").Map | null = null;
    const fullscreenMarkers = fullMarkersRef.current;
    const routeLayers = routeLayersRef.current;
    const resizeHandles: Array<ReturnType<typeof setTimeout>> = [];

    async function initialiseFullMap() {
      const L = await import("leaflet");
      const container = fullMapContainerRef.current;
      if (disposed || !container) return;

      const map = L.map(container, { scrollWheelZoom: true, zoomControl: true });
      map.getContainer().addEventListener("greenshare-popup-resize", () => {
        map.eachLayer((layer) => { if (layer instanceof L.Popup) layer.update(); });
      });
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
          buildPopup(library, equipment.filter((item) => item.currentLocationId === library.id), availability, availabilityError, false),
          { maxWidth: 320, autoPan: true, autoPanPaddingTopLeft: [16, 16], autoPanPaddingBottomRight: [16, 16] }
        );
        marker.on("click", () => focusLocation(library.id));
        fullscreenMarkers.set(library.id, marker);
      }

      const selection = selectedId ? fullscreenMarkers.get(selectedId) : null;
      if (routeRef.current) {
        routeLayersRef.current.full = addRouteToMap(L, map, routeRef.current);
      } else if (selection) {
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
      routeLayers.full = null;
    };
    // Opening/closing creates or removes a dedicated Leaflet instance.
    // Subsequent selection changes are managed by focusLocation().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded, loading, error, libraries, equipment, availability, availabilityError, focusLocation]);

  // Refresh the visible route without rebuilding collection point markers.
  useEffect(() => {
    let disposed = false;
    async function updateRoute() {
      const L = await import("leaflet");
      if (disposed) return;
      for (const mode of ["mini", "full"] as const) {
        const map = mode === "mini" ? mapRef.current : fullMapRef.current;
        routeLayersRef.current[mode]?.remove();
        routeLayersRef.current[mode] = null;
        if (map && route) {
          routeLayersRef.current[mode] = addRouteToMap(L, map, route);
        }
      }
    }
    void updateRoute();
    return () => { disposed = true; };
  }, [route]);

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

      <div className="mb-5 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm" aria-label="Route planner">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900">Route planner</h3>
            <p className="text-sm text-slate-600">
              {selectedId
                ? `Destination: ${libraries.find((item) => item.id === selectedId)?.name ?? "Selected collection point"}`
                : "Select a collection point to calculate a route."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={locateUser} disabled={locating}
              className="rounded-lg border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50">
              {locating ? "Locating..." : origin ? "Update my location" : "Use my location"}
            </button>
            <label htmlFor="greenshare-route-mode" className="sr-only">Travel mode</label>
            <select id="greenshare-route-mode" value={travelMode}
              onChange={(event) => { setTravelMode(event.target.value as TravelMode); clearRoute(); }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800">
              <option value="driving">Driving</option>
              <option value="walking">Walking</option>
            </select>
            <button type="button" onClick={() => void calculateRoute()}
              disabled={!selectedId || !origin || routing}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
              {routing ? "Calculating..." : "Calculate route"}
            </button>
            {route && <button type="button" onClick={clearRoute}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700">Clear route</button>}
          </div>
        </div>
        {origin && <p className="mt-2 text-xs text-emerald-800">Your location is available for this session. It is sent only when you calculate a route.</p>}
        {routeError && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{routeError}</p>}
        {route && <p role="status" className="mt-3 text-sm font-semibold text-emerald-900">
          {route.mode === "walking" ? "Walking" : "Driving"} · {route.distanceMiles.toFixed(1)} miles · about {Math.max(1, Math.round(route.durationMinutes))} minutes
          <button type="button" className="ml-3 underline" onClick={() => { window.location.hash = "greenshare-full-map"; }}>View directions</button>
        </p>}
      </div>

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
          <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
            <div ref={fullMapContainerRef}
              className="min-h-60 w-full flex-1 lg:min-h-0"
              role="region" aria-label="Interactive fullscreen Leaflet map of GreenShare collection points" />
            {route && (
              <aside className="max-h-65 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 lg:max-h-none lg:w-80"
                aria-label="Route directions">
                <h3 className="font-bold text-slate-900">{route.mode === "walking" ? "Walking" : "Driving"} directions</h3>
                <p className="mt-1 text-sm text-emerald-800">
                  {route.distanceMiles.toFixed(1)} miles · about {Math.max(1, Math.round(route.durationMinutes))} minutes
                </p>
                <ol className="mt-4 list-inside list-decimal space-y-3 text-sm text-slate-700">
                  {route.steps.map((step, index) => (
                    <li key={`${index}-${step.instruction}`}>
                      {step.instruction}
                      <span className="ml-1 text-xs text-slate-500">
                        ({step.distanceMiles.toFixed(2)} mi)
                      </span>
                    </li>
                  ))}
                </ol>
                {route.steps.length === 0 && <p className="mt-3 text-sm text-slate-600">No detailed instructions were returned.</p>}
              </aside>
            )}
          </div>
          <div className="px-3 py-2 text-xs text-slate-500">
            Demonstration locations are approximate. © OpenStreetMap contributors.
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
