import mongoose from "mongoose";
import { describe, expect, it, vi } from "vitest";
import type { Search } from "../../../domain/search.js";
import { createCachedPair, fixtureId, makeRoom } from "../../../test-utils/fixtures.js";
import type { Models } from "../../db/schemas.js";
import { createMongoRepositories } from "./index.js";
import { cacheToDoc, roomToDoc, searchToDoc } from "./mappers.js";

const objectId = (n: number) => new mongoose.Types.ObjectId(fixtureId(n));
const room = (n: number) => ({ ...makeRoom(n), providerId: "provider-1" });

/** A Mongoose query whose lean() and exec() give `value`. */
function query(value: unknown) {
  const chain = { sort: vi.fn(), lean: vi.fn(), exec: vi.fn().mockResolvedValue(value) };
  chain.sort.mockReturnValue(chain);
  chain.lean.mockReturnValue(chain);
  return chain;
}

describe("MongoDB rooms (no server)", () => {
  function setup(found: unknown, written: unknown = {}) {
    const model = {
      find: vi.fn(() => query(found)),
      findById: vi.fn(() => query(found)),
      findOne: vi.fn(() => query(found)),
      updateOne: vi.fn(() => query(written)),
    };
    const { rooms } = createMongoRepositories({ rooms: model } as unknown as Models);
    return { model, rooms };
  }

  it("lists every room, or only those with a status", async () => {
    const { model, rooms } = setup([roomToDoc(room(1))]);
    await expect(rooms.findAll()).resolves.toEqual([room(1)]);
    expect(model.find).toHaveBeenLastCalledWith({});
    await rooms.findAll({ status: "AVAILABLE" });
    expect(model.find).toHaveBeenLastCalledWith({ status: "AVAILABLE" });
  });

  it("finds a room by id and answers null for an unknown one", async () => {
    await expect(setup(roomToDoc(room(1))).rooms.findById(fixtureId(1))).resolves.toEqual(room(1));
    await expect(setup(null).rooms.findById(fixtureId(9))).resolves.toBeNull();
  });

  it("does not query for an id that is not an ObjectId", async () => {
    const { model, rooms } = setup(null);
    await expect(rooms.findById("not-an-id")).resolves.toBeNull();
    await expect(rooms.removeByProvider("not-an-id", "provider-1")).resolves.toBe("not_found");
    expect(model.findById).not.toHaveBeenCalled();
    expect(model.findOne).not.toHaveBeenCalled();
  });

  it("returns rooms in the requested order and leaves out the missing ones", async () => {
    const { model, rooms } = setup([roomToDoc(room(1)), roomToDoc(room(2))]);
    const found = await rooms.findByIds([fixtureId(2), "bad", fixtureId(3), fixtureId(1)]);
    expect(found.map(({ id }) => id)).toEqual([fixtureId(2), fixtureId(1)]);
    expect(model.find).toHaveBeenCalledWith({
      _id: { $in: [objectId(2), objectId(3), objectId(1)] },
    });
  });

  it("lists a provider's rooms without the removed ones", async () => {
    const { model, rooms } = setup([roomToDoc(room(1))]);
    await expect(rooms.findByProviderId("provider-1")).resolves.toHaveLength(1);
    expect(model.find).toHaveBeenCalledWith({
      providerId: "provider-1",
      status: { $ne: "REMOVED" },
    });
  });

  it("marks the provider's room as removed", async () => {
    const now = new Date("2026-12-20T08:00:00Z");
    const { model, rooms } = setup(roomToDoc(room(1)));
    await expect(rooms.removeByProvider(fixtureId(1), "provider-1", now)).resolves.toBe("removed");
    expect(model.updateOne).toHaveBeenCalledWith(
      { _id: objectId(1), providerId: "provider-1" },
      { $set: { status: "REMOVED", updatedAt: now } },
    );
  });

  it("changes nothing when the room is already removed or is not the provider's", async () => {
    const removed = setup(roomToDoc({ ...room(1), status: "REMOVED" }));
    await expect(removed.rooms.removeByProvider(fixtureId(1), "provider-1")).resolves.toBe(
      "already_removed",
    );
    const other = setup(null);
    await expect(other.rooms.removeByProvider(fixtureId(1), "provider-2")).resolves.toBe(
      "not_found",
    );
    expect(removed.model.updateOne).not.toHaveBeenCalled();
    expect(other.model.updateOne).not.toHaveBeenCalled();
  });

  it.each([
    [1, "inserted"],
    [0, "updated"],
  ])("with %i upserted documents the scraped room is %s", async (upsertedCount, outcome) => {
    const { model, rooms } = setup(null, { upsertedCount });
    const input = room(1);
    await expect(rooms.upsertBySourceUrl?.(input)).resolves.toBe(outcome);
    const [filter, update, options] = model.updateOne.mock.calls[0] as unknown as [
      unknown,
      { $set: Record<string, unknown>; $setOnInsert: Record<string, unknown> },
      unknown,
    ];
    expect(filter).toEqual({ "source.url": input.source.url });
    expect(options).toEqual({ upsert: true });
    // A new scrape must never reopen a rented room or reset its trust score.
    expect(update.$set).not.toHaveProperty("status");
    expect(update.$set).not.toHaveProperty("trustScore");
    expect(update.$setOnInsert).toMatchObject({ status: "AVAILABLE", providerId: "provider-1" });
  });
});

describe("MongoDB searches and commute cache (no server)", () => {
  const search: Search = {
    id: fixtureId(20),
    query: null,
    parsed: {
      budget: null,
      priceRange: null,
      district: [],
      amenities: [],
      roomType: null,
      minArea: null,
      destinations: [],
    },
    budget: null,
    priceRange: null,
    importance: { budget: "medium", commute: "medium", quiet: "medium", traffic: "medium" },
    destinations: [],
    analyzed: false,
    filters: { districts: [], minArea: null, amenities: [], roomType: null },
    results: [],
    nearMatches: [],
    createdAt: new Date("2026-12-20T08:00:00Z"),
    updatedAt: new Date("2026-12-20T08:00:00Z"),
  };

  function setup(found: unknown) {
    const model = {
      findById: vi.fn(() => query(found)),
      findOne: vi.fn(() => query(found)),
      replaceOne: vi.fn(() => query(undefined)),
    };
    const models = { searches: model, commuteCache: model } as unknown as Models;
    const { searches, commuteCache } = createMongoRepositories(models);
    return { model, searches, commuteCache };
  }

  it("replaces a saved search by id and reads it back", async () => {
    const { model, searches } = setup(searchToDoc(search));
    await searches.save(search);
    expect(model.replaceOne).toHaveBeenCalledWith({ _id: objectId(20) }, searchToDoc(search), {
      upsert: true,
    });
    await expect(searches.findById(search.id)).resolves.toEqual(search);
  });

  it("answers null for an unknown or malformed search id", async () => {
    const { model, searches } = setup(null);
    await expect(searches.findById(fixtureId(21))).resolves.toBeNull();
    await expect(searches.findById("bad")).resolves.toBeNull();
    expect(model.findById).toHaveBeenCalledTimes(1);
  });

  it("stores one commute per room and destination and reads it back", async () => {
    const entry = createCachedPair();
    const key = { roomId: objectId(3), destinationKey: entry.destinationKey };
    const { model, commuteCache } = setup(cacheToDoc(entry));
    await commuteCache.save(entry);
    expect(model.replaceOne).toHaveBeenCalledWith(key, cacheToDoc(entry), { upsert: true });
    await expect(commuteCache.find(entry.roomId, entry.destinationKey)).resolves.toEqual(entry);
    expect(model.findOne).toHaveBeenCalledWith(key);
  });

  it("answers null for a commute that is not cached or a malformed room id", async () => {
    const { model, commuteCache } = setup(null);
    await expect(commuteCache.find(fixtureId(1), "10,106")).resolves.toBeNull();
    await expect(commuteCache.find("bad", "10,106")).resolves.toBeNull();
    expect(model.findOne).toHaveBeenCalledTimes(1);
  });
});
