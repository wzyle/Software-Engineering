import { describe, expect, it } from "vitest";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import type { Search } from "../../domain/search.js";
import type { CachedCommute } from "../repositories/commute-cache.repository.js";
import {
  cacheToDoc,
  docToCache,
  docToRoom,
  docToSearch,
  roomToDoc,
  searchToDoc,
} from "../repositories/mongo/mappers.js";
import { createCommuteCacheSchema, createRoomSchema, type CommuteCacheDoc } from "./schemas.js";
import { rid } from "../../test-utils/ids.js";

// These tests cover the pure parts of the Mongo layer. Queries against a real server are not
// exercised here (no database in CI); see apps/api/README.md.
describe("Mongo mappers", () => {
  it("round-trips a room through its document, with GeoJSON [lng, lat] coordinates", () => {
    const room = createSeedRooms()[0];
    if (!room) throw new Error("seed missing");
    const doc = roomToDoc(room);
    expect(doc._id.toHexString()).toBe(rid(1));
    expect(doc.location).toEqual({ type: "Point", coordinates: [106.6665, 10.7742] });
    expect(docToRoom(doc)).toEqual(room);
  });

  it("round-trips a search with its snapshot", () => {
    const commutes = [
      {
        destinationName: "ĐH Bách Khoa",
        distanceKm: 0.7,
        motorbike: { minutes: 3, km: 1, source: "estimate" as const, fromCache: false },
        walking: { minutes: 12, source: "estimate" as const, fromCache: false },
        bus: { minutes: 12, route: "93", source: "estimate" as const },
        metro: { available: false, minutes: null, station: null, source: "estimate" as const },
      },
    ];
    const search: Search = {
      id: rid(1),
      query: "phòng quận 10",
      parsed: { budget: 4_000_000, district: ["Quận 10"], amenities: ["Máy lạnh"], roomType: null },
      budget: 4_000_000,
      importance: { budget: "high", commute: "low", quiet: "medium", traffic: "medium" },
      destinations: [
        { name: "ĐH Bách Khoa", address: "Q10", lat: 10.7721, lng: 106.6604, priority: 3 },
      ],
      analyzed: true,
      filters: { districts: ["Quận 10"], minArea: 20, amenities: ["Máy lạnh"], roomType: null },
      results: [{ roomId: rid(1), commutes, evaluation: null }],
      nearMatches: [
        { roomId: rid(3), commutes, evaluation: null, overBudget: 400_000, closerByMinutes: 6 },
      ],
      createdAt: new Date("2026-11-24T10:00:00Z"),
      updatedAt: new Date("2026-11-24T10:05:00Z"),
    };
    const doc = searchToDoc(search);
    expect(doc.destinations[0]?.location.coordinates).toEqual([106.6604, 10.7721]);
    expect(doc.results[0]?.roomId.toHexString()).toBe(rid(1));
    expect(docToSearch(doc)).toEqual(search);
  });

  it("round-trips a search without text, budget or analysis", () => {
    const search: Search = {
      id: rid(2),
      query: null,
      parsed: { budget: null, district: [], amenities: [], roomType: null },
      budget: null,
      importance: { budget: "medium", commute: "medium", quiet: "medium", traffic: "medium" },
      destinations: [],
      analyzed: false,
      filters: { districts: [], minArea: null, amenities: ["Gác lửng"], roomType: null },
      results: [],
      nearMatches: [],
      createdAt: new Date("2026-11-24T10:00:00Z"),
      updatedAt: new Date("2026-11-24T10:00:00Z"),
    };
    expect(docToSearch(searchToDoc(search))).toEqual(search);
  });

  it("round-trips a commute cache entry and treats missing metro fields as null", () => {
    const entry: CachedCommute = {
      roomId: rid(1),
      destinationKey: "10.7721,106.6604",
      distanceKm: 0.7,
      motorbikeMin: 3,
      motorbikeKm: 1,
      walkingMin: 12,
      busMin: 12,
      busRoute: rid(93),
      metroMin: null,
      metroStation: null,
      computedAt: new Date("2026-11-24T10:00:00Z"),
    };
    expect(docToCache(cacheToDoc(entry))).toEqual(entry);
    const stored: Partial<CommuteCacheDoc> = cacheToDoc(entry);
    delete stored.metroMin;
    delete stored.metroStation;
    expect(docToCache(stored as CommuteCacheDoc)).toEqual(entry);
  });
});

describe("Mongo indexes from the contract", () => {
  it("indexes rooms by location (2dsphere) and by status + price", () => {
    const indexes = createRoomSchema().indexes();
    expect(indexes).toContainEqual([{ location: "2dsphere" }, expect.any(Object)]);
    expect(indexes).toContainEqual([{ status: 1, price: 1 }, expect.any(Object)]);
  });

  it("makes commuteCache roomId + destinationKey unique", () => {
    expect(createCommuteCacheSchema().indexes()).toContainEqual([
      { roomId: 1, destinationKey: 1 },
      expect.objectContaining({ unique: true }),
    ]);
  });
});
