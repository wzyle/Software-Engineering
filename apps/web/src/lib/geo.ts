import { METRO_STATIONS } from "@/data/places";
import type { MetroStation } from "@/types/room";

interface LatLng {
  lat: number;
  lng: number;
}

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance between two points in km (haversine). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const earthRadiusKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(h));
}

export interface NearestStation {
  station: MetroStation;
  /** Distance in km */
  distance: number;
}

export function nearestStation(point: LatLng): NearestStation {
  let best: NearestStation | null = null;
  for (const station of METRO_STATIONS) {
    const distance = haversineKm(point, station);
    if (!best || distance < best.distance) best = { station, distance };
  }
  if (!best) throw new Error("No metro stations configured");
  return best;
}

const COMPASS = ["bắc", "đông bắc", "đông", "đông nam", "nam", "tây nam", "tây", "tây bắc"];

/** Vietnamese compass direction from one point towards another. */
export function compassDirection(from: LatLng, to: LatLng): string {
  const dx = (to.lng - from.lng) * Math.cos(toRad(from.lat));
  const dy = to.lat - from.lat;
  const angle = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
  return COMPASS[Math.round(angle / 45) % 8] ?? "bắc";
}
