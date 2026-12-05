import "server-only";

import { NextResponse } from "next/server";

type TravelMode = "walking" | "driving";
interface Coordinates {
  latitude: number;
  longitude: number;
}

interface RouteRequest {
  origin?: Coordinates;
  destination?: Coordinates;
  mode?: TravelMode;
}

interface OrsStep {
  instruction?: unknown;
  distance?: unknown;
  duration?: unknown;
  name?: unknown;
}

function isValidCoordinates(value: unknown): value is Coordinates {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.latitude === "number" &&
    Number.isFinite(record.latitude) &&
    record.latitude >= -90 &&
    record.latitude <= 90 &&
    typeof record.longitude === "number" &&
    Number.isFinite(record.longitude) &&
    record.longitude >= -180 &&
    record.longitude <= 180
  );
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTESERVICE_API_KEY?.trim();
  if (!apiKey) {
    return errorResponse(
      "Routing is not configured. Set OPENROUTESERVICE_API_KEY on the server.",
      503
    );
  }

  let body: RouteRequest;
  try {
    body = (await request.json()) as RouteRequest;
  } catch {
    return errorResponse("Invalid JSON request.", 400);
  }

  if (
    !isValidCoordinates(body?.origin) ||
    !isValidCoordinates(body?.destination) ||
    (body.mode !== "walking" && body.mode !== "driving")
  ) {
    return errorResponse("Valid origin, destination and travel mode are required.", 400);
  }

  const profile = body.mode === "walking" ? "foot-walking" : "driving-car";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(
      `https://api.heigit.org/openrouteservice/v2/directions/${profile}/geojson`,
      {
        method: "POST",
        headers: {
          Authorization: apiKey,
          "Content-Type": "application/json",
          Accept: "application/geo+json",
        },
        body: JSON.stringify({
          coordinates: [
            [body.origin.longitude, body.origin.latitude],
            [body.destination.longitude, body.destination.latitude],
          ],
          instructions: true,
          language: "en",
          units: "mi",
        }),
        signal: controller.signal,
        cache: "no-store",
      }
    );

    if (!response.ok) {
      if (response.status === 429) return errorResponse("Routing request limit reached. Try again later.", 429);
      if (response.status === 401 || response.status === 403)
        return errorResponse("Routing service authentication failed.", 502);
      return errorResponse("Routing service is currently unavailable.", 502);
    }

    const result: unknown = await response.json();
    if (!result || typeof result !== "object")
      return errorResponse("Routing service returned an invalid response.", 502);

    const features = (result as { features?: unknown }).features;
    if (!Array.isArray(features) || features.length === 0)
      return errorResponse("No route was found for the selected locations.", 404);

    const feature = features[0] as {
      geometry?: { type?: unknown; coordinates?: unknown };
      properties?: {
        summary?: { distance?: unknown; duration?: unknown };
        segments?: Array<{ steps?: OrsStep[] }>;
      };
    };
    const coords = feature.geometry?.coordinates;
    const summary = feature.properties?.summary;
    if (
      feature.geometry?.type !== "LineString" ||
      !Array.isArray(coords) ||
      !coords.every((pair) =>
        Array.isArray(pair) && pair.length >= 2 &&
        typeof pair[0] === "number" && Number.isFinite(pair[0]) &&
        typeof pair[1] === "number" && Number.isFinite(pair[1])
      ) ||
      typeof summary?.distance !== "number" || !Number.isFinite(summary.distance) ||
      typeof summary?.duration !== "number" || !Number.isFinite(summary.duration)
    ) return errorResponse("Routing service returned incomplete route data.", 502);

    const steps = (feature.properties?.segments ?? [])
      .flatMap((segment) => segment.steps ?? [])
      .filter((step) => typeof step.instruction === "string")
      .map((step) => ({
        instruction: step.instruction as string,
        road: typeof step.name === "string" ? step.name : "",
        distanceMiles: typeof step.distance === "number" ? step.distance : 0,
        durationMinutes: typeof step.duration === "number" ? step.duration / 60 : 0,
      }));

    return NextResponse.json(
      {
        mode: body.mode,
        distanceMiles: summary.distance,
        durationMinutes: summary.duration / 60,
        // GeoJSON uses [longitude, latitude]; Leaflet needs [latitude, longitude].
        path: (coords as number[][]).map((pair) => [pair[1], pair[0]]),
        steps,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError")
      return errorResponse("Routing service timed out. Please retry.", 504);
    return errorResponse("Unable to calculate a route at this time.", 502);
  } finally {
    clearTimeout(timeout);
  }
}
