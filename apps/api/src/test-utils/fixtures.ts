import type { Room } from "../domain/room.js";
import { DEST_A, DEST_B, fixtureId, makeRoom } from "../data/seed/fixture-room.js";
import type { CachedCommute } from "../infrastructure/repositories/commute-cache.repository.js";
import { destinationKey } from "../modules/commute/geo.js";

export { DEST_A, DEST_B, fixtureId, makeRoom, minutesAway } from "../data/seed/fixture-room.js";
export type { FixtureRoomOptions } from "../data/seed/fixture-room.js";

/** Fixture numbers, so tests can read as prose. */
export const FIXTURE = {
  AC_FASTEST: 1,
  AC_2: 2,
  AC_3: 3,
  AC_SLOWEST: 4,
  NO_AC: 5,
  NEAR: 6,
  RENTED: 7,
  REMOVED: 8,
} as const;

/**
 * Rooms for the contract rules, all measured from DEST_A:
 * - four AVAILABLE rooms within 4,000,000 with an air conditioner: 12, 14, 16 and 18 minutes
 * - one more AVAILABLE room without an air conditioner (3 minutes, so it would distort an average)
 * - one AVAILABLE room at 4,400,000 with an air conditioner, 6 minutes (the near match)
 * - one RENTED and one REMOVED room
 */
export function createFixtureRooms(): Room[] {
  return [
    makeRoom(FIXTURE.AC_FASTEST, { price: 3_000_000, minutes: 12 }),
    makeRoom(FIXTURE.AC_2, { price: 3_200_000, minutes: 14 }),
    makeRoom(FIXTURE.AC_3, { price: 3_400_000, minutes: 16 }),
    makeRoom(FIXTURE.AC_SLOWEST, { price: 3_600_000, minutes: 18 }),
    makeRoom(FIXTURE.NO_AC, { price: 3_500_000, minutes: 3, amenities: ["WC riêng"] }),
    makeRoom(FIXTURE.NEAR, { price: 4_400_000, minutes: 6 }),
    makeRoom(FIXTURE.RENTED, { price: 3_100_000, minutes: 4, status: "RENTED" }),
    makeRoom(FIXTURE.REMOVED, { price: 3_100_000, minutes: 4, status: "REMOVED" }),
  ];
}

/** A routed answer already saved for (AC_3, DEST_A). The estimate would be 16 minutes. */
export function createCachedPair(): CachedCommute {
  return {
    roomId: fixtureId(FIXTURE.AC_3),
    destinationKey: destinationKey(DEST_A),
    distanceKm: 2.7,
    motorbikeMin: 17,
    motorbikeKm: 6.8,
    walkingMin: 85,
    busMin: 40,
    busRoute: "52",
    metroMin: null,
    metroStation: null,
    computedAt: new Date("2026-11-20T08:00:00.000Z"),
  };
}

/** The pair that is not cached: (AC_3, DEST_B). */
export const UNCACHED_DESTINATION = DEST_B;
