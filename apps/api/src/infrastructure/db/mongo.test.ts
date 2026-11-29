import { Mongoose } from "mongoose";
import { describe, expect, it, vi } from "vitest";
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
import {
  createCommuteCacheSchema,
  createRoomSchema,
  createSearchSchema,
  type CommuteCacheDoc,
  type Models,
} from "./schemas.js";
import { seedExpandedDemo } from "./seed.js";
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

  it("round-trips a search with its snapshot", async () => {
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
      parsed: {
        budget: 4_000_000,
        district: ["Quận 10"],
        amenities: ["Máy lạnh"],
        roomType: null,
        minArea: null,
        destinations: [],
      },
      budget: 4_000_000,
      importance: { budget: "high", commute: "low", quiet: "medium", traffic: "medium" },
      destinations: [
        { name: "ĐH Bách Khoa", address: "Q10", lat: 10.7721, lng: 106.6604, priority: 3 },
      ],
      analyzed: true,
      filters: {
        districts: ["Quận 10"],
        minArea: 20,
        amenities: ["Máy lạnh"],
        roomType: null,
      },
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
    const legacyRange = { min: null, max: 4_000_000, minInclusive: true, maxInclusive: true };
    expect(docToSearch(doc)).toEqual({
      ...search,
      priceRange: legacyRange,
      parsed: { ...search.parsed, priceRange: legacyRange },
    });

    const parsedRange = {
      min: 3_000_000,
      max: 5_000_000,
      minInclusive: false,
      maxInclusive: false,
    };
    const appliedRange = { ...parsedRange, max: null };
    const newSearch: Search = {
      ...search,
      budget: null,
      priceRange: appliedRange,
      parsed: { ...search.parsed, budget: parsedRange.max, priceRange: parsedRange },
    };
    const SearchModel = new Mongoose().model("TestSearch", createSearchSchema());
    const stored = new SearchModel(searchToDoc(newSearch));
    await expect(stored.validate()).resolves.toBeUndefined();
    expect(docToSearch(stored.toObject())).toEqual(newSearch);

    const cleared = { ...search, priceRange: null, parsed: { ...search.parsed, priceRange: null } };
    expect(docToSearch(searchToDoc(cleared))).toEqual(cleared);
  });

  it("round-trips a search without text, budget or analysis", () => {
    const search: Search = {
      id: rid(2),
      query: null,
      parsed: {
        budget: null,
        district: [],
        amenities: [],
        roomType: null,
        minArea: null,
        destinations: [],
      },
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
    expect(docToSearch(searchToDoc(search))).toEqual({
      ...search,
      priceRange: null,
      parsed: { ...search.parsed, priceRange: null },
    });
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

describe("expanded demo seeding", () => {
  it("counts missing rooms in a dry run and writes only insert-on-miss operations", async () => {
    const countDocuments = vi.fn().mockResolvedValue(14);
    const createIndexes = vi.fn().mockResolvedValue(undefined);
    const bulkWrite = vi.fn().mockResolvedValueOnce({ upsertedCount: 100 }).mockResolvedValueOnce({
      upsertedCount: 0,
    });
    const model = { db: { name: "homie_demo_preview" }, countDocuments, createIndexes, bulkWrite };
    const rooms = model as unknown as Models["rooms"];

    await expect(seedExpandedDemo(rooms, true)).resolves.toEqual({
      originalRooms: 14,
      expandedRooms: 100,
      roomsToInsert: 100,
    });
    expect(countDocuments).toHaveBeenCalledWith({ _id: { $in: expect.any(Array) } });
    expect(createIndexes).not.toHaveBeenCalled();
    expect(bulkWrite).not.toHaveBeenCalled();

    await expect(seedExpandedDemo(rooms, false)).resolves.toMatchObject({ roomsToInsert: 100 });
    await expect(seedExpandedDemo(rooms, false)).resolves.toMatchObject({ roomsToInsert: 0 });
    const [firstRun, secondRun] = bulkWrite.mock.calls.map(([operations]) => operations);
    expect(firstRun).toHaveLength(114);
    expect(secondRun).toEqual(firstRun);
    for (const operation of firstRun) {
      expect(operation).toEqual({
        updateOne: {
          filter: { _id: expect.anything() },
          update: { $setOnInsert: expect.objectContaining({ status: expect.any(String) }) },
          upsert: true,
        },
      });
    }

    await expect(
      seedExpandedDemo(
        { ...model, db: { name: "homie_test" } } as unknown as Models["rooms"],
        false,
      ),
    ).rejects.toThrow("Demo commands require --target=");
    expect(bulkWrite).toHaveBeenCalledTimes(2);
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
