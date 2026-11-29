import type { LatLng } from "../../domain/room.js";
import { haversineKm, METRO_STATIONS, nearestStation, type MetroStation } from "./geo.js";

/**
 * Assumptions of the Metro estimate. They are not taken from the operator's timetable.
 * - speedKmH: average speed while moving, applied to the straight hops between neighbouring
 *   stations in line order (a little shorter than the real track).
 * - stopMinutes: time lost at each station passed through, between boarding and alighting.
 * - waitMinutes: reaching the platform and waiting for a train.
 * - maxAccessKm: Metro is offered only when both ends are this close, in a straight line, to their
 *   nearest station.
 */
export const METRO_ASSUMPTIONS = {
  speedKmH: 40,
  stopMinutes: 0.5,
  waitMinutes: 5,
  maxAccessKm: 1.3,
} as const;

export interface MetroPlan {
  board: MetroStation;
  alight: MetroStation;
}

/** The boarding and alighting stations, or null when Metro is not a sensible choice. */
export function planMetro(origin: LatLng, target: LatLng): MetroPlan | null {
  const from = nearestStation(origin);
  const to = nearestStation(target);
  const { maxAccessKm } = METRO_ASSUMPTIONS;
  if (from.distanceKm > maxAccessKm || to.distanceKm > maxAccessKm) return null;
  if (from.station.name === to.station.name) return null;
  return { board: from.station, alight: to.station };
}

/** The stations of a ride in travel order, from the boarding one to the alighting one. */
export function stationsOfRide({ board, alight }: MetroPlan): MetroStation[] {
  const [from, to] = [board, alight].map((station) =>
    METRO_STATIONS.findIndex(({ name }) => name === station.name),
  ) as [number, number];
  const stations = METRO_STATIONS.slice(Math.min(from, to), Math.max(from, to) + 1);
  return from <= to ? stations : stations.reverse();
}

/** Length of the straight hops between neighbouring stations of a ride. */
export function rideKm(plan: MetroPlan): number {
  const stations = stationsOfRide(plan);
  return stations
    .slice(1)
    .reduce((sum, station, i) => sum + haversineKm(stations[i] as MetroStation, station), 0);
}

/** Ride time along line 1: the hops between the two stations in order, plus the stops between. */
export function rideMinutes(plan: MetroPlan): number {
  const km = rideKm(plan);
  const stops = Math.max(0, stationsOfRide(plan).length - 2);
  return (km / METRO_ASSUMPTIONS.speedKmH) * 60 + stops * METRO_ASSUMPTIONS.stopMinutes;
}
