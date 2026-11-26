import { estimateCommute } from "../../modules/commute/estimator.js";
import { destinationKey } from "../../modules/commute/geo.js";
import { DEST_B, fixtureId, makeRoom } from "./fixture-room.js";
import type { SeedData } from "./index.js";

export const HM29_DB_NAME = "homie_test";
export const HM29_PROFILES = ["baseline", "budget-boundary", "near-match-boundary"] as const;
export type Hm29Profile = (typeof HM29_PROFILES)[number];

const roomsByProfile = {
  baseline: () => [
    makeRoom(1, { price: 3_000_000, minutes: 12 }),
    makeRoom(2, { price: 3_200_000, minutes: 13 }),
    makeRoom(3, { price: 3_400_000, minutes: 14 }),
    makeRoom(4, { price: 3_600_000, minutes: 15 }),
    makeRoom(5, { price: 3_500_000, minutes: 3, amenities: ["WC riêng"] }),
    makeRoom(6, { price: 4_400_000, minutes: 6 }),
    makeRoom(7, { price: 3_100_000, minutes: 4, status: "RENTED" }),
    makeRoom(8, { price: 3_100_000, minutes: 4, status: "REMOVED" }),
  ],
  "budget-boundary": () => [
    makeRoom(20, { price: 3_999_999 }),
    makeRoom(21, { price: 4_000_000 }),
    makeRoom(22, { price: 4_000_001 }),
  ],
  "near-match-boundary": () => [
    makeRoom(30, { price: 3_000_000, minutes: 18 }),
    makeRoom(31, { price: 3_500_000, minutes: 22 }),
    makeRoom(32, { price: 4_600_000, minutes: 14 }),
    makeRoom(33, { price: 4_600_000, minutes: 15 }),
    makeRoom(34, { price: 4_600_001, minutes: 14 }),
  ],
} satisfies Record<Hm29Profile, () => SeedData["rooms"]>;

export const HM29_ROOM_IDS = HM29_PROFILES.flatMap((profile) =>
  roomsByProfile[profile]().map(({ id }) => id),
);

export function createHm29SeedData(profile: Hm29Profile): SeedData {
  const rooms = roomsByProfile[profile]();
  // Keep destination A uncached so travel-time assertions use the coordinate-based estimate.
  const cachedRoom = rooms.find(({ id }) => id === fixtureId(3));
  if (!cachedRoom) return { rooms, commuteCache: [] };

  const commute = estimateCommute({ id: cachedRoom.id, ...cachedRoom.location }, DEST_B);
  return {
    rooms,
    commuteCache: [
      {
        roomId: cachedRoom.id,
        destinationKey: destinationKey(DEST_B),
        distanceKm: commute.distanceKm,
        motorbikeMin: commute.motorbike.minutes,
        motorbikeKm: commute.motorbike.km,
        walkingMin: commute.walking.minutes,
        busMin: commute.bus.minutes,
        busRoute: commute.bus.route,
        metroMin: commute.metro.minutes,
        metroStation: commute.metro.station,
        computedAt: new Date("2026-11-26T08:00:00.000Z"),
      },
    ],
  };
}
