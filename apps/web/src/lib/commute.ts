import type { Commute, Place } from "@/types/room";
import { haversineKm, nearestStation } from "./geo";

interface Point {
  id?: number;
  lat: number;
  lng: number;
}

const BUS_ROUTES = ["52", "104", "18", "93", "150", "08"] as const;

/** Alternative bus route shown next to the main one. */
export const BUS_ROUTE_ALTERNATIVE: Readonly<Record<string, string>> = {
  "52": "93",
  "104": "18",
  "18": "150",
  "93": "52",
  "150": "08",
  "08": "104",
};

/**
 * Mock commute estimate from a room to a destination, derived from the
 * straight-line distance. Replace with a routing API later.
 */
export function estimateCommute(room: Point, dest: Place): Commute {
  const distance = haversineKm(room, dest);
  const road = distance * 1.35;
  const moto = { min: Math.max(3, Math.round((road / 24) * 60)), km: Math.round(road * 10) / 10 };
  const walk = { min: Math.round((road / 4.8) * 60) };
  const routeIndex = ((room.id ?? 0) + Math.round(distance * 3)) % BUS_ROUTES.length;
  const bus = {
    min: Math.round((road / 15) * 60 + 8),
    route: BUS_ROUTES[routeIndex] ?? BUS_ROUTES[0],
  };

  const fromRoom = nearestStation(room);
  const fromDest = nearestStation(dest);
  let metro: Commute["metro"] = null;
  if (
    fromRoom.distance <= 1.3 &&
    fromDest.distance <= 1.3 &&
    fromRoom.station.n !== fromDest.station.n
  ) {
    const ride = ((haversineKm(fromRoom.station, fromDest.station) * 1.15) / 35) * 60;
    metro = {
      min: Math.round(
        ((fromRoom.distance * 1.2) / 4.8) * 60 + ((fromDest.distance * 1.2) / 4.8) * 60 + ride + 5,
      ),
      station: fromRoom.station.n,
    };
  }

  return { km: Math.round(distance * 10) / 10, moto, walk, bus, metro };
}
