import type { Commute } from "../../domain/commute.js";
import type { LatLng } from "../../domain/room.js";
import { haversineKm, nearestStation } from "./geo.js";

const ROAD_FACTOR = 1.35;
const MOTORBIKE_KMH = 24;
const WALKING_KMH = 4.8;
const BUS_KMH = 15;
const BUS_WAITING_MINUTES = 8;
const METRO_MAX_ACCESS_KM = 1.3;
const METRO_KMH = 35;
const METRO_RIDE_FACTOR = 1.15;
const METRO_ACCESS_FACTOR = 1.2;
const METRO_TRANSFER_MINUTES = 5;
const BUS_ROUTES = ["52", "104", "18", "93", "150", "08"] as const;

export interface CommuteOrigin extends LatLng {
  id: string;
}

export interface CommuteTarget extends LatLng {
  name: string;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Numeric part of an id, or a character sum for non-numeric ids, used to vary bus routes. */
function routeSeed(id: string): number {
  const numeric = Number.parseInt(id, 10);
  if (Number.isFinite(numeric)) return numeric;
  return [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

/** Road distance in km for the estimate: straight line times the road factor. */
export function estimateRoadKm(origin: LatLng, target: LatLng): number {
  return haversineKm(origin, target) * ROAD_FACTOR;
}

export function motorbikeMinutes(km: number): number {
  return Math.round((km / MOTORBIKE_KMH) * 60);
}

export function walkingMinutes(km: number): number {
  return Math.round((km / WALKING_KMH) * 60);
}

/** Pure estimate of travel times from a room to one destination. No I/O. */
export function estimateCommute(origin: CommuteOrigin, target: CommuteTarget): Commute {
  const distance = haversineKm(origin, target);
  const road = distance * ROAD_FACTOR;

  const fromRoom = nearestStation(origin);
  const fromTarget = nearestStation(target);
  const metroAvailable =
    fromRoom.distanceKm <= METRO_MAX_ACCESS_KM &&
    fromTarget.distanceKm <= METRO_MAX_ACCESS_KM &&
    fromRoom.station.name !== fromTarget.station.name;

  let metroMinutes: number | null = null;
  if (metroAvailable) {
    const ride =
      ((haversineKm(fromRoom.station, fromTarget.station) * METRO_RIDE_FACTOR) / METRO_KMH) * 60;
    metroMinutes = Math.round(
      ((fromRoom.distanceKm * METRO_ACCESS_FACTOR) / WALKING_KMH) * 60 +
        ((fromTarget.distanceKm * METRO_ACCESS_FACTOR) / WALKING_KMH) * 60 +
        ride +
        METRO_TRANSFER_MINUTES,
    );
  }

  return {
    destinationName: target.name,
    distanceKm: round1(distance),
    // Without a routed answer, motorbike and walking use the straight-line distance.
    motorbike: {
      minutes: motorbikeMinutes(distance),
      km: round1(distance),
      source: "estimate",
      fromCache: false,
    },
    walking: { minutes: walkingMinutes(distance), source: "estimate", fromCache: false },
    bus: {
      minutes: Math.round((road / BUS_KMH) * 60 + BUS_WAITING_MINUTES),
      route:
        BUS_ROUTES[(routeSeed(origin.id) + Math.round(distance * 3)) % BUS_ROUTES.length] ?? "52",
      source: "estimate",
    },
    metro: {
      available: metroAvailable,
      minutes: metroMinutes,
      station: metroAvailable ? fromRoom.station.name : null,
      source: "estimate",
    },
  };
}
