import type { Room } from "../../domain/room.js";
import type { Destination } from "../../domain/search.js";
import { createSeedRooms } from "./rooms.seed.js";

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
