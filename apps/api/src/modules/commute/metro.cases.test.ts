import { describe, expect, it } from "vitest";
import { createLogger } from "../../common/logger.js";
import { CATALOG_METRO_STATIONS, CATALOG_PLACES } from "../../data/geo/catalog.js";
import type { Commute } from "../../domain/commute.js";
import type { Room } from "../../domain/room.js";
import type { Destination } from "../../domain/search.js";
import { MemoryCommuteCacheRepository } from "../../infrastructure/repositories/memory/memory-commute-cache.repository.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import { rid } from "../../test-utils/ids.js";
import { routingAnswering, routingFailing } from "../../test-utils/test-app.js";
import { DefaultCommuteService } from "./commute.service.js";
import { estimateCommute } from "./estimator.js";
import { destinationKey, METRO_STATIONS, nearestStation } from "./geo.js";

const logger = createLogger("silent");
const rooms = createSeedRooms();

function room(n: number): Room {
  const found = rooms.find((r) => r.id === rid(n));
  if (!found) throw new Error("seed room missing");
  return found;
}

function destination(name: string): Destination {
  const station = CATALOG_METRO_STATIONS.find((s) => `Ga ${s.name}` === name);
  const entry = station ?? CATALOG_PLACES.find((p) => p.name === name);
  if (!entry) throw new Error(`catalogue entry missing: ${name}`);
  return { name, address: entry.address, lat: entry.lat, lng: entry.lng, priority: 1 };
}

const UIT = destination("Đại học Công nghệ Thông tin");
const TAO_DAN = destination("Công viên Tao Đàn");
const PHUOC_LONG = destination("Ga Phước Long");

const unavailable = { available: false, minutes: null, station: null, source: "estimate" };
const via = (station: string, minutes: number) => ({
  available: true,
  minutes,
  station,
  source: "estimate",
});

describe("Metro uses all 14 stations of the catalogue", () => {
  it("has the whole line in order", () => {
    expect(METRO_STATIONS).toHaveLength(14);
    expect(METRO_STATIONS.map((s) => s.name)).toEqual(CATALOG_METRO_STATIONS.map((s) => s.name));
  });

  it.each([
    [UIT, "Đại học Quốc gia"],
    [TAO_DAN, "Bến Thành"],
    [PHUOC_LONG, "Phước Long"],
  ])("finds the nearest station of %o", (target, station) => {
    const nearest = nearestStation(target);
    expect(nearest.station.name).toBe(station);
    expect(nearest.distanceKm).toBeLessThanOrEqual(1.3);
  });
});

/** Quick cases of the handover note, with rooms of the seed data. */
const CASES: ReadonlyArray<[string, Destination, number, object]> = [
  ["UIT", UIT, 4, via("Công viên Văn Thánh", 52)],
  ["UIT", UIT, 12, via("Công viên Văn Thánh", 53)],
  ["UIT", UIT, 5, via("Thủ Đức", 33)],
  ["UIT", UIT, 11, via("Bến Thành", 57)],
  ["UIT", UIT, 1, unavailable],
  ["Tao Đàn", TAO_DAN, 4, via("Công viên Văn Thánh", 37)],
  ["Tao Đàn", TAO_DAN, 12, via("Công viên Văn Thánh", 37)],
  ["Tao Đàn", TAO_DAN, 5, via("Thủ Đức", 50)],
  ["Tao Đàn", TAO_DAN, 11, unavailable], // same station at both ends
  ["Tao Đàn", TAO_DAN, 1, unavailable],
  ["ga Phước Long", PHUOC_LONG, 4, via("Công viên Văn Thánh", 31)],
  ["ga Phước Long", PHUOC_LONG, 12, via("Công viên Văn Thánh", 32)],
  ["ga Phước Long", PHUOC_LONG, 5, via("Thủ Đức", 24)],
  ["ga Phước Long", PHUOC_LONG, 11, via("Bến Thành", 36)],
  ["ga Phước Long", PHUOC_LONG, 1, unavailable],
];

describe("quick cases: UIT, Tao Đàn and ga Phước Long", () => {
  it.each(CASES)("%s from room %#", (_label, target, n, expected) => {
    const origin = room(n);
    expect(estimateCommute({ id: origin.id, ...origin.location }, target).metro).toEqual(expected);
  });
});

/** A fake routing service puts road times in the cache, which is where stale Metro came from. */
describe("Metro is recalculated even when road times come from commuteCache", () => {
  async function cachedPair(stale: { metroMin: number | null; metroStation: string | null }) {
    const cache = new MemoryCommuteCacheRepository();
    const routing = routingAnswering(4.2);
    const service = new DefaultCommuteService(routing, cache, logger);
    const [first] = await service.commutesFor(room(5), [PHUOC_LONG]);
    const saved = await cache.find(room(5).id, destinationKey(PHUOC_LONG));
    if (!saved) throw new Error("the routed answer was not cached");
    // An entry written by the earlier 7-station calculation.
    await cache.save({ ...saved, ...stale });
    const [second] = await service.commutesFor(room(5), [PHUOC_LONG]);
    return { first: first as Commute, second: second as Commute, saved, routing };
  }

  it.each([
    { metroMin: null, metroStation: null },
    { metroMin: 99, metroStation: "GIÁ TRỊ CŨ" },
  ])("ignores the saved Metro value %o", async (stale) => {
    const { first, second, saved, routing } = await cachedPair(stale);
    expect(saved).toMatchObject({ metroMin: null, metroStation: null, busMin: null });
    expect(second.motorbike).toMatchObject({ source: "routing", fromCache: true });
    expect(second.walking).toMatchObject({ source: "routing", fromCache: true });
    expect(second.metro).toEqual(via("Thủ Đức", 24));
    expect(second.metro).toEqual(first.metro);
    expect(routing.route).toHaveBeenCalledTimes(1);
  });

  it("still gives Metro when routing fails", async () => {
    const service = new DefaultCommuteService(
      routingFailing(),
      new MemoryCommuteCacheRepository(),
      logger,
    );
    const [commute] = await service.commutesFor(room(5), [PHUOC_LONG]);
    expect(commute?.metro).toEqual(via("Thủ Đức", 24));
    expect(commute?.motorbike.source).toBe("estimate");
  });
});
