import { CATALOG_METRO_STATIONS } from "../../data/geo/catalog.js";
import type { LatLng } from "../../domain/room.js";

export interface MetroStation extends LatLng {
  name: string;
}

/** All of Metro Line 1, from the shared catalogue. */
export const METRO_STATIONS: readonly MetroStation[] = CATALOG_METRO_STATIONS.map(
  ({ name, lat, lng }) => ({ name, lat, lng }),
);

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in km (haversine). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const earthRadiusKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(x));
}

export interface NearestStation {
  station: MetroStation;
  distanceKm: number;
}

export function nearestStation(point: LatLng): NearestStation {
  let best: NearestStation | undefined;
  for (const station of METRO_STATIONS) {
    const distanceKm = haversineKm(point, station);
    if (!best || distanceKm < best.distanceKm) best = { station, distanceKm };
  }
  if (!best) throw new Error("No metro stations configured");
  return best;
}

/** "lat,lng" rounded to 4 decimals, the key used by the commute cache. */
export function destinationKey(point: LatLng): string {
  return `${point.lat.toFixed(4)},${point.lng.toFixed(4)}`;
}
