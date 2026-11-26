import request from "supertest";
import { expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createLogger } from "../../common/logger.js";
import { loadConfig } from "../../config/env.js";
import { createContainer } from "../../container.js";
import { DEST_A } from "../../data/seed/fixture-room.js";
import { createSeedData } from "../../data/seed/index.js";
import { createMongoRepositories } from "../repositories/mongo/index.js";
import { connectMongo, initializeMongo } from "./connection.js";
import { seedPrototypeIfEmpty } from "./seed.js";

it("smokes the shared homie demo through search, details, destination update and comparison", async () => {
  const uri = process.env.HOMIE_DEMO_MONGODB_URI;
  if (!uri || !uri.startsWith("mongodb+srv://homie_demo:") || uri.includes("<PASSWORD>")) {
    throw new Error("Set HOMIE_DEMO_MONGODB_URI for homie_demo in apps/api/.env.");
  }
  const mongo = await connectMongo(uri, "homie");
  let searchId: string | undefined;
  try {
    await initializeMongo(mongo.models);
    if (await seedPrototypeIfEmpty(mongo.models)) {
      expect(await mongo.models.rooms.countDocuments()).toBe(createSeedData().rooms.length);
    }

    const config = loadConfig({});
    const logger = createLogger("silent");
    const { apiRouter } = createContainer({
      config,
      logger,
      repositories: createMongoRepositories(mongo.models),
    });
    const api = request(createApp({ logger, corsOrigins: config.corsOrigins, apiRouter }));
    await api.get("/health").expect(200);
    const searches = "/api/v1/searches";
    const created = await api
      .post(searches)
      .send({ budget: 10_000_000, analyze: true })
      .expect(201);
    searchId = created.body.searchId as string;
    const path = `${searches}/${searchId}`;
    expect((await api.get(path).expect(200)).body).toEqual(created.body);
    expect(created.body.results.length).toBeGreaterThanOrEqual(2);
    const roomIds = created.body.results
      .slice(0, 2)
      .map((item: { room: { id: string } }) => item.room.id);
    const updated = await api
      .put(`${path}/destinations`)
      .send({ destinations: [DEST_A] })
      .expect(200);
    expect(updated.body.searchId).toBe(searchId);
    expect((await api.get(path).expect(200)).body).toEqual(updated.body);
    await api.get(`/api/v1/rooms/${roomIds[0]}?searchId=${searchId}`).expect(200);
    const compared = await api
      .post("/api/v1/rooms/compare")
      .send({ searchId, roomIds })
      .expect(200);
    expect(compared.body.rooms).toHaveLength(2);
    expect(compared.body.unavailableRooms).toEqual([]);
  } finally {
    try {
      if (searchId) await mongo.models.searches.deleteOne({ _id: searchId });
    } finally {
      await mongo.close();
    }
  }
});
