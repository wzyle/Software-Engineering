import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createSeedData } from "./index.js";
import { seedDatabase } from "../../infrastructure/db/seed.js";
import type { Models } from "../../infrastructure/db/schemas.js";
import { destinationKey } from "../../modules/commute/geo.js";
import { createTestApp } from "../../test-utils/test-app.js";
import { rid } from "../../test-utils/ids.js";
import { PLACES } from "./places.seed.js";

describe("seed data", () => {
  it("uses fixed ObjectIds and is identical on every call, so a rerun restores the same records", () => {
    const first = createSeedData();
    const second = createSeedData();
    expect(second).toEqual(first);
    const ids = first.rooms.map((room) => room.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^[0-9a-f]{24}$/.test(id))).toBe(true);
    expect(ids[0]).toBe("65f0c0de0000000000000001");
  });

  it("has AVAILABLE, RENTED and REMOVED rooms", () => {
    const statuses = createSeedData().rooms.map((room) => room.status);
    expect(statuses.filter((s) => s === "AVAILABLE")).toHaveLength(12);
    expect(statuses).toContain("RENTED");
    expect(statuses).toContain("REMOVED");
  });

  it("has valid destinations and one cached route: room 1 to ĐH Bách Khoa", () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(2);
    const { commuteCache } = createSeedData();
    expect(commuteCache).toHaveLength(1);
    const bachKhoa = PLACES.find((p) => p.name === "ĐH Bách Khoa");
    expect(commuteCache[0]).toMatchObject({
      roomId: rid(1),
      destinationKey: bachKhoa ? destinationKey(bachKhoa) : "",
    });
  });
});

describe("seedDatabase (idempotent upserts)", () => {
  function fakeModels() {
    const rooms = vi.fn().mockResolvedValue({});
    const commuteCache = vi.fn().mockResolvedValue({});
    const models = {
      rooms: { bulkWrite: rooms },
      commuteCache: { bulkWrite: commuteCache },
    } as unknown as Models;
    return { models, rooms, commuteCache };
  }

  it("writes every room and the cached route as upserts keyed by fixed ids", async () => {
    const { models, rooms, commuteCache } = fakeModels();
    const summary = await seedDatabase(models);
    expect(summary).toEqual({ rooms: 14, commuteCache: 1 });

    const roomOps = rooms.mock.calls[0]?.[0] as Array<{
      replaceOne: { filter: { _id: { toHexString(): string } }; upsert: boolean };
    }>;
    expect(roomOps).toHaveLength(14);
    expect(roomOps.every((op) => op.replaceOne.upsert)).toBe(true);
    expect(roomOps[0]?.replaceOne.filter._id.toHexString()).toBe(rid(1));

    const cacheOps = commuteCache.mock.calls[0]?.[0] as Array<{
      replaceOne: { filter: { destinationKey: string }; upsert: boolean };
    }>;
    expect(cacheOps[0]?.replaceOne.upsert).toBe(true);
    expect(cacheOps[0]?.replaceOne.filter.destinationKey).toBe("10.7721,106.6604");
  });

  it("sends exactly the same operations on every run", async () => {
    const run = async () => {
      const { models, rooms, commuteCache } = fakeModels();
      await seedDatabase(models);
      return JSON.stringify([rooms.mock.calls[0]?.[0], commuteCache.mock.calls[0]?.[0]]);
    };
    expect(await run()).toBe(await run());
  });
});

describe("the in-memory API starts with the seed", () => {
  it("answers 410 for the RENTED seed room and 404 for the REMOVED one", async () => {
    const { app } = await createTestApp();
    expect((await request(app).get(`/api/v1/rooms/${rid(13)}`)).status).toBe(410);
    expect((await request(app).get(`/api/v1/rooms/${rid(14)}`)).status).toBe(404);
    expect((await request(app).get(`/api/v1/rooms/${rid(1)}`)).status).toBe(200);
  });

  it("serves the seeded cached route with fromCache true", async () => {
    const { app } = await createTestApp();
    const response = await request(app)
      .post("/api/v1/searches")
      .send({
        budget: 4_000_000,
        destinations: [{ name: "ĐH Bách Khoa", lat: 10.7721, lng: 106.6604, priority: 3 }],
      });
    const room1 = response.body.results.find((r: { room: { id: string } }) => r.room.id === rid(1));
    expect(room1.commutes[0].motorbike).toMatchObject({
      minutes: 5,
      source: "routing",
      fromCache: true,
    });
    const room3 = response.body.results.find((r: { room: { id: string } }) => r.room.id === rid(3));
    expect(room3.commutes[0].motorbike).toMatchObject({ source: "estimate", fromCache: false });
  });
});
