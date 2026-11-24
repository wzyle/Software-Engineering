import type { Room } from "../domain/room.js";
import type { Destination } from "../domain/search.js";
import { createSeedRooms } from "../data/seed/rooms.seed.js";
import type { CachedCommute } from "../infrastructure/repositories/commute-cache.repository.js";
import { destinationKey } from "../modules/commute/geo.js";

/** Kilometres per degree of latitude on the sphere used by the haversine formula. */
const KM_PER_DEGREE = (6371 * Math.PI) / 180;
/** Estimator: road = 1.35 x straight line, motorbike 24 km/h, so 1 minute = 0.4 km of road. */
const STRAIGHT_KM_PER_MINUTE = 0.4 / 1.35;

export const DEST_A: Destination = {
  name: "ĐH Bách Khoa",
  address: "268 Lý Thường Kiệt, Quận 10",
  lat: 10.7721,
  lng: 106.6604,
  priority: 3,
};

export const DEST_B: Destination = {
  name: "Landmark 81 (Bình Thạnh)",
  address: "208 Nguyễn Hữu Cảnh, Bình Thạnh",
  lat: 10.7951,
  lng: 106.7218,
  priority: 1,
};

/** Fixed ObjectId of the n-th fixture room. */
export const fixtureId = (n: number): string =>
  `65f1f1f1${"0".repeat(13)}${n.toString(16).padStart(3, "0")}`;

/** A point due north of `from` whose estimated motorbike time to `from` is exactly `minutes`. */
export function minutesAway(from: { lat: number; lng: number }, minutes: number) {
  return { lat: from.lat + (minutes * STRAIGHT_KM_PER_MINUTE) / KM_PER_DEGREE, lng: from.lng };
}

export interface FixtureRoomOptions extends Partial<Omit<Room, "id" | "location">> {
  /** Estimated motorbike minutes to DEST_A (default 10). */
  minutes?: number;
}

/** A complete AVAILABLE room with an air conditioner, placed `minutes` away from DEST_A. */
export function makeRoom(n: number, options: FixtureRoomOptions = {}): Room {
  const { minutes = 10, ...overrides } = options;
  const [base] = createSeedRooms();
  if (!base) throw new Error("seed missing");
  return {
    ...base,
    id: fixtureId(n),
    title: `Phòng thử nghiệm ${n}`,
    address: `${n} Đường thử nghiệm, Quận 10`,
    district: "Quận 10",
    location: minutesAway(DEST_A, minutes),
    price: 3_500_000,
    area: 20,
    amenities: ["Máy lạnh", "WC riêng"],
    status: "AVAILABLE",
    images: [],
    ...overrides,
  };
}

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
