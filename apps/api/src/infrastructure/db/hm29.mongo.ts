import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createLogger } from "../../common/logger.js";
import { loadConfig } from "../../config/env.js";
import { createContainer } from "../../container.js";
import { DEST_A, DEST_B, fixtureId } from "../../data/seed/fixture-room.js";
import { HM29_DB_NAME, HM29_ROOM_IDS, type Hm29Profile } from "../../data/seed/hm29.seed.js";
import type { Commute } from "../../domain/commute.js";
import { destinationKey } from "../../modules/commute/geo.js";
import { routingAnswering, routingFailing } from "../../test-utils/test-app.js";
import { createClients } from "../clients/index.js";
import type { RoutingClient } from "../clients/routing.client.js";
import { createMongoRepositories } from "../repositories/mongo/index.js";
import { connectMongo, initializeMongo, type MongoHandle } from "./connection.js";
import { assertFixtureRoomsOnly, seedDatabase, seedPrototypeIfEmpty } from "./seed.js";

const searches = "/api/v1/searches";
const compare = "/api/v1/rooms/compare";
const budget = 4_000_000;
const analyzed = {
  budget,
  filters: { amenities: ["Máy lạnh"] },
  destinations: [DEST_A],
  analyze: true,
};

interface Result {
  room: { id: string };
  commutes: Commute[];
}

const resultIds = (results: Result[]) => results.map(({ room }) => room.id);

describe("HM-29 on homie_test", () => {
  let mongo: MongoHandle;
  let ready = false;
  const searchIds: string[] = [];
  const logger = createLogger("silent");
  const config = loadConfig({});

  function api(routing?: RoutingClient) {
    const clients = createClients(config);
    const { apiRouter } = createContainer({
      config,
      logger,
      repositories: createMongoRepositories(mongo.models),
      clients: { ...clients, routing: routing ?? clients.routing },
    });
    return request(createApp({ logger, corsOrigins: config.corsOrigins, apiRouter }));
  }

  async function search(body: object, client = api()) {
    const response = await client.post(searches).send(body).expect(201);
    searchIds.push(response.body.searchId as string);
    return response.body;
  }

  const reset = (profile?: Hm29Profile) => seedDatabase(mongo.models, profile);

  async function expectRooms(numbers: number[]) {
    const rooms = await mongo.models.rooms.find({}, { _id: 1 }).lean();
    expect(rooms.map(({ _id }) => _id.toHexString()).sort()).toEqual(numbers.map(fixtureId).sort());
  }

  beforeAll(async () => {
    // The database is always homie_test, whatever the app is configured to use. Routing stays off
    // because the clients are built from an empty environment.
    const uri = process.env.MONGODB_TEST_URI?.trim() || process.env.MONGODB_URI?.trim();
    if (!uri) {
      throw new Error(
        "test:mongo is missing MONGODB_TEST_URI (or MONGODB_URI) in apps/api/.env. " +
          "Use an Atlas account that can read and write homie_test.",
      );
    }
    if (/<[^>]*password[^>]*>/i.test(uri)) {
      throw new Error("The test connection string still contains the <password> placeholder.");
    }
    mongo = await connectMongo(uri, HM29_DB_NAME);
    await assertFixtureRoomsOnly(mongo.models);
    await initializeMongo(mongo.models);
    ready = true;
  });

  afterAll(async () => {
    try {
      if (ready) {
        await mongo.models.searches.deleteMany({ _id: { $in: searchIds } });
        await reset();
      }
    } finally {
      await mongo?.close();
    }
  });

  it("initializes the contract indexes without auto-seeding, then restores baseline twice", async () => {
    const before = await mongo.models.rooms.countDocuments();
    expect(await seedPrototypeIfEmpty(mongo.models)).toBe(false);
    expect(await mongo.models.rooms.countDocuments()).toBe(before);
    const indexes = await mongo.models.rooms.listIndexes();
    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: { location: "2dsphere" } }),
        expect.objectContaining({ key: { status: 1, price: 1 } }),
      ]),
    );
    expect(await mongo.models.commuteCache.listIndexes()).toContainEqual(
      expect.objectContaining({ key: { roomId: 1, destinationKey: 1 }, unique: true }),
    );
    for (let run = 0; run < 2; run++) {
      expect(await reset()).toEqual({ rooms: 8, commuteCache: 1 });
      await expectRooms([1, 2, 3, 4, 5, 6, 7, 8]);
      expect(
        await mongo.models.commuteCache.countDocuments({ roomId: { $in: HM29_ROOM_IDS } }),
      ).toBe(1);
    }
  });

  it("SR08 returns room 6 with 8 minutes saved and persists POST, GET and PUT snapshots", async () => {
    await reset();
    const body = await search(analyzed);
    const path = `${searches}/${body.searchId}`;
    expect(resultIds(body.results).sort()).toEqual([1, 2, 3, 4].map(fixtureId));
    for (const [index, minutes] of [12, 13, 14, 15].entries()) {
      expect(
        body.results.find(({ room }: Result) => room.id === fixtureId(index + 1)).commutes[0]
          .motorbike,
      ).toMatchObject({ minutes, source: "estimate", fromCache: false });
    }
    expect(resultIds(body.nearMatches)).toEqual([fixtureId(6)]);
    expect(body.nearMatches[0]).toMatchObject({
      overBudget: 400_000,
      closerByMinutes: 8,
      commutes: [{ motorbike: { minutes: 6 } }],
    });
    const offline = routingFailing();
    const reloaded = await api(offline).get(path).expect(200);
    expect(reloaded.body).toEqual(body);
    expect(offline.distances).not.toHaveBeenCalled();
    const updated = await api()
      .put(`${path}/destinations`)
      .send({ destinations: [DEST_B] })
      .expect(200);
    expect(updated.body.searchId).toBe(body.searchId);
    expect(updated.body.destinations).toEqual([DEST_B]);
    expect(updated.body.results[0].commutes[0].destinationName).toBe(DEST_B.name);
    expect((await api().get(path).expect(200)).body).toEqual(updated.body);
  });

  it("CR05 rejects five valid result IDs with 422", async () => {
    await reset();
    const body = await search({ budget });
    const roomIds = resultIds(body.results);
    expect([...roomIds].sort()).toEqual([1, 2, 3, 4, 5].map(fixtureId));
    await api().post(compare).send({ searchId: body.searchId, roomIds }).expect(422);
  });

  it.each([
    { caseId: "CR10", reason: "RENTED", numbers: [1, 2, 3] },
    { caseId: "CR11", reason: "REMOVED", numbers: [1, 2, 3] },
    { caseId: "CR12", reason: "NOT_FOUND", numbers: [1, 2, 3] },
    { caseId: "CR13", reason: "RENTED", numbers: [1, 2] },
  ] as const)(
    "$caseId compares live room state and restores the fixture",
    async ({ reason, numbers }) => {
      await reset();
      const roomIds = numbers.map(fixtureId);
      const body = await search({ budget });
      const target = { _id: roomIds.at(-1) };
      if (reason === "NOT_FOUND") {
        expect((await mongo.models.rooms.deleteOne(target)).deletedCount).toBe(1);
      } else {
        expect((await mongo.models.rooms.updateOne(target, { status: reason })).modifiedCount).toBe(
          1,
        );
      }
      const response = await api()
        .post(compare)
        .send({ searchId: body.searchId, roomIds })
        .expect(200);
      expect(resultIds(response.body.rooms)).toEqual(roomIds.slice(0, -1));
      expect(response.body.unavailableRooms).toEqual([{ roomId: target._id, reason }]);
      if (numbers.length === 2) expect(response.body.summary).toBeNull();
      else expect(response.body.summary).not.toBeNull();

      await reset();
      expect(await mongo.models.rooms.countDocuments({ ...target, status: "AVAILABLE" })).toBe(1);
      const next = await search({ budget });
      expect(next.searchId).not.toBe(body.searchId);
      expect(resultIds(next.results)).toContain(target._id);
    },
  );

  it("switches profiles and includes prices exactly at the budget and near-match thresholds", async () => {
    await reset();
    await reset("budget-boundary");
    await expectRooms([20, 21, 22]);
    expect(await mongo.models.commuteCache.countDocuments({ roomId: { $in: HM29_ROOM_IDS } })).toBe(
      0,
    );
    expect(resultIds((await search({ budget, analyze: false })).results)).toEqual(
      [20, 21].map(fixtureId),
    );

    await reset("near-match-boundary");
    await expectRooms([30, 31, 32, 33, 34]);
    const result = await search(analyzed);
    expect(resultIds(result.results).sort()).toEqual([30, 31].map(fixtureId));
    expect(resultIds(result.nearMatches)).toEqual([fixtureId(32)]);
    expect(result.nearMatches[0]).toMatchObject({ overBudget: 600_000, closerByMinutes: 6 });

    await reset();
    await expectRooms([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("uses a seeded cache hit, persists a routed miss and estimates an uncached failure", async () => {
    await reset();
    try {
      const roomId = fixtureId(3);
      const path = `/api/v1/rooms/${roomId}`;
      const cacheKey = { roomId, destinationKey: destinationKey(DEST_A) };
      const { searchId } = await search({ budget, destinations: [DEST_B, DEST_A] });
      const url = `${path}?searchId=${searchId}`;
      // Details uses the snapshot. Use a search whose filters exclude this room to call routing.
      const missing = await search({ budget: 1, destinations: [DEST_B, DEST_A] });
      const uncachedUrl = `${path}?searchId=${missing.searchId}`;
      const failing = routingFailing();
      const failure = await api(failing).get(uncachedUrl).expect(200);
      expect(failure.body.commutes.map(({ motorbike }: Commute) => motorbike)).toMatchObject([
        { source: "routing", fromCache: true },
        { source: "estimate", fromCache: false, minutes: 14 },
      ]);
      // one road table and one walking table for the missing pair
      expect(failing.distances).toHaveBeenCalledTimes(2);
      expect(await mongo.models.commuteCache.exists(cacheKey)).toBeNull();

      const answering = routingAnswering(8);
      const routed = await api(answering).get(uncachedUrl).expect(200);
      expect(routed.body.commutes[1].motorbike).toMatchObject({ minutes: 20, fromCache: false });
      expect(answering.distances).toHaveBeenCalledTimes(2);
      expect((await mongo.models.commuteCache.findOne(cacheKey).lean())?.motorbikeMin).toBe(20);

      failing.distances.mockClear();
      const cached = await api(failing).get(uncachedUrl).expect(200);
      expect(cached.body.commutes[1].motorbike).toMatchObject({ minutes: 20, fromCache: true });
      expect(failing.distances).not.toHaveBeenCalled();
      expect((await api().get(url).expect(200)).body.commutes[1].motorbike.minutes).toBe(14);
    } finally {
      await reset();
    }
  });
});
