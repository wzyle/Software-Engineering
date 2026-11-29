import mongoose from "mongoose";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createLogger } from "../../common/logger.js";
import { DefaultCommuteService } from "../../modules/commute/commute.service.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import { createTestApp, routingAnswering } from "../../test-utils/test-app.js";
import { MemoryCommuteCacheRepository } from "../repositories/memory/memory-commute-cache.repository.js";
import { cacheToDoc, docToCache, docToSearch, searchToDoc } from "../repositories/mongo/mappers.js";
import { createModels } from "./schemas.js";

/** Mongoose validates and casts documents without a server. */
const models = createModels(mongoose.createConnection());

describe("what the API saves fits the database schema", () => {
  it.each([
    { query: "phòng từ 3 đến 5 triệu gần UIT, có máy lạnh", analyze: true },
    { query: "phòng trên 3 triệu" },
    { query: "phòng từ 25m2 ở quận 10" },
    { budget: 3_500_000.5 },
    { priceRange: { min: 3_000_000 } },
    { filters: { amenities: ["Máy lạnh"] } },
  ])("%o survives a write and a read", async (body) => {
    const { app, repositories } = await createTestApp();
    const created = await request(app).post("/api/v1/searches").send(body);
    expect(created.status).toBe(201);
    const search = await repositories.searches.findById(created.body.searchId);
    if (!search) throw new Error("not saved");

    const document = new models.searches(searchToDoc(search));
    expect(document.validateSync()?.message).toBeUndefined();
    const read = docToSearch(document.toObject());
    expect(read.parsed).toEqual(search.parsed);
    expect(read.priceRange ?? null).toEqual(search.priceRange ?? null);
    expect(read.budget).toBe(search.budget);
    expect(read.destinations).toEqual(search.destinations);
  });

  it("stores a routed commute with empty bus and Metro fields", async () => {
    const cache = new MemoryCommuteCacheRepository();
    const [room] = createSeedRooms();
    if (!room) throw new Error("seed missing");
    const destination = { name: "X", address: "", lat: 10.8, lng: 106.7, priority: 1 };
    await new DefaultCommuteService(routingAnswering(4), cache, createLogger("silent")).commutesFor(
      room,
      [destination],
    );
    const entry = await cache.find(room.id, "10.8000,106.7000");
    if (!entry) throw new Error("not cached");
    const document = new models.commuteCache(cacheToDoc(entry));
    expect(document.validateSync()?.message).toBeUndefined();
    expect(docToCache(document.toObject())).toEqual(entry);
  });
});
