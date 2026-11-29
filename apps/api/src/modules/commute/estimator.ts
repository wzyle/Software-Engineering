import type { Commute } from "../../domain/commute.js";
import type { LatLng } from "../../domain/room.js";
import { haversineKm } from "./geo.js";
import { METRO_ASSUMPTIONS, planMetro, rideMinutes, type MetroPlan } from "./metro.js";

const ROAD_FACTOR = 1.35;
const MOTORBIKE_KMH = 24;
const WALKING_KMH = 4.8;
const BUS_KMH = 15;
const BUS_WAITING_MINUTES = 8;
const BUS_ROUTES = ["52", "104", "18", "93", "150", "08"] as const;

export interface CommuteOrigin extends LatLng {
  id: string;
}

export interface CommuteTarget extends LatLng {
  name: string;
}

/** Routed walking distances of the two Metro legs; a missing one is estimated. */
export interface MetroWalks {
  boardKm?: number | null | undefined;
  alightKm?: number | null | undefined;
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

export function motorbikeMinutes(roadKm: number): number {
  return Math.max(3, Math.round((roadKm / MOTORBIKE_KMH) * 60));
}

export function walkingMinutes(roadKm: number): number {
  return Math.round((roadKm / WALKING_KMH) * 60);
}

/**
 * Metro time: walk to the station, wait, ride, walk from the station. The commute and the route
 * endpoint both use this. The three whole parts add up to the total; the train part includes the
 * wait.
 */
export function metroTimes(origin: LatLng, target: LatLng, plan: MetroPlan, walks: MetroWalks) {
  const boardKm = walks.boardKm ?? estimateRoadKm(origin, plan.board);
  const alightKm = walks.alightKm ?? estimateRoadKm(plan.alight, target);
  const toStation = (boardKm / WALKING_KMH) * 60;
  const fromStation = (alightKm / WALKING_KMH) * 60;
  const total = Math.round(
    toStation + fromStation + METRO_ASSUMPTIONS.waitMinutes + rideMinutes(plan),
  );
  const walkTo = Math.round(toStation);
  const walkFrom = Math.round(fromStation);
  return { total, walkTo, train: total - walkTo - walkFrom, walkFrom, boardKm, alightKm };
}

/** Pure estimate of travel times from a room to one destination. No I/O. */
export function estimateCommute(
  origin: CommuteOrigin,
  target: CommuteTarget,
  metroWalks: MetroWalks = {},
): Commute {
  const distance = haversineKm(origin, target);
  const road = distance * ROAD_FACTOR;
  const plan = planMetro(origin, target);

  return {
    destinationName: target.name,
    distanceKm: round1(distance),
    motorbike: {
      minutes: motorbikeMinutes(road),
      km: round1(road),
      source: "estimate",
      fromCache: false,
    },
    walking: { minutes: walkingMinutes(road), source: "estimate", fromCache: false },
    bus: {
      minutes: Math.round((road / BUS_KMH) * 60 + BUS_WAITING_MINUTES),
      route:
        BUS_ROUTES[(routeSeed(origin.id) + Math.round(distance * 3)) % BUS_ROUTES.length] ?? "52",
      source: "estimate",
    },
    metro: {
      available: plan !== null,
      minutes: plan ? metroTimes(origin, target, plan, metroWalks).total : null,
      station: plan?.board.name ?? null,
      source: "estimate",
    },
  };
}
