import type { Room } from "../../domain/room.js";
import type { CachedCommute } from "../../infrastructure/repositories/commute-cache.repository.js";
import { destinationKey } from "../../modules/commute/geo.js";
import { createExpandedDemoRooms } from "./expanded-demo.seed.js";
import { PLACES } from "./places.seed.js";
import { createSeedRooms, seedRoomId } from "./rooms.seed.js";

export interface SeedData {
  rooms: Room[];
  /** Routed commutes that are already known: one (room, destination) pair is cached, the others are not. */
  commuteCache: CachedCommute[];
}

/**
 * Everything the memory mode starts with and the seed command writes. Ids are fixed, so running the
 * seed again restores the same records. Contents: 114 rooms (the 12 prototype rooms and the 100
 * rooms of the expanded demo catalogue, all AVAILABLE, plus one RENTED and one REMOVED room) and one
 * cached route: room 1 to ĐH Bách Khoa. Every other room and destination pair is calculated on
 * demand.
 */
export function createSeedData(): SeedData {
  const bachKhoa = PLACES.find((place) => place.name === "ĐH Bách Khoa");
  if (!bachKhoa) throw new Error("seed place missing");
  return {
    rooms: [...createSeedRooms(), ...createExpandedDemoRooms()],
    commuteCache: [
      {
        roomId: seedRoomId(1),
        destinationKey: destinationKey(bachKhoa),
        distanceKm: 0.7,
        motorbikeMin: 5,
        motorbikeKm: 1.9,
        walkingMin: 24,
        busMin: null,
        busRoute: null,
        metroMin: null,
        metroStation: null,
        computedAt: new Date("2026-11-20T08:00:00.000Z"),
      },
    ],
  };
}
