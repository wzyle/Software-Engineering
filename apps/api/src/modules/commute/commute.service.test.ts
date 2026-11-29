import { describe, expect, it, vi } from "vitest";
import { ExternalServiceError } from "../../common/http.js";
import { createLogger } from "../../common/logger.js";
import type { RoutingClient } from "../../infrastructure/clients/routing.client.js";
import type { CommuteCacheRepository } from "../../infrastructure/repositories/commute-cache.repository.js";
import { MemoryCommuteCacheRepository } from "../../infrastructure/repositories/memory/memory-commute-cache.repository.js";
import {
  DEST_A,
  DEST_B,
  FIXTURE,
  createCachedPair,
  createFixtureRooms,
  fixtureId,
} from "../../test-utils/fixtures.js";
import { DefaultCommuteService } from "./commute.service.js";

const logger = createLogger("silent");
const rooms = createFixtureRooms();
const room = (() => {
  const found = rooms.find((r) => r.id === fixtureId(FIXTURE.AC_3));
  if (!found) throw new Error("fixture missing");
  return found;
})();

function routingReturning(distanceKm: number | null) {
  return { route: vi.fn().mockResolvedValue(distanceKm === null ? null : { distanceKm }) };
}

function brokenCache() {
  return {
    find: vi.fn().mockRejectedValue(new Error("db down")),
    save: vi.fn().mockRejectedValue(new Error("db down")),
  } satisfies CommuteCacheRepository;
}

describe("commute lookup order: cache, then routing, then estimate", () => {
  it("1. uses the cache first: routed values, fromCache true, no routing call", async () => {
    const cache = new MemoryCommuteCacheRepository();
    await cache.save(createCachedPair());
    const routing = routingReturning(9.9);
    const service = new DefaultCommuteService(routing, cache, logger);

    const [commute] = await service.commutesFor(room, [DEST_A]);
    expect(commute?.motorbike).toEqual({
      minutes: 17,
      km: 6.8,
      source: "routing",
      fromCache: true,
    });
    expect(commute?.walking).toEqual({ minutes: 85, source: "routing", fromCache: true });
    expect(commute?.bus.source).toBe("estimate");
    expect(commute?.bus.minutes).not.toBe(40); // recalculated, not the saved value
    expect(commute?.metro).toEqual({
      available: false,
      minutes: null,
      station: null,
      source: "estimate",
    });
    expect(routing.route).not.toHaveBeenCalled();
  });

  it("2. asks the routing service on a miss, then saves the routed answer (upsert)", async () => {
    const cache = new MemoryCommuteCacheRepository();
    const routing = routingReturning(5.4);
    const now = new Date("2026-11-25T01:00:00Z");
    const service = new DefaultCommuteService(routing, cache, logger, () => now);

    const [first] = await service.commutesFor(room, [DEST_B]);
    expect(first?.motorbike).toEqual({ minutes: 14, km: 5.4, source: "routing", fromCache: false });
    expect(first?.walking).toEqual({ minutes: 68, source: "routing", fromCache: false });
    expect(first?.bus.source).toBe("estimate");

    const saved = await cache.find(room.id, "10.7951,106.7218");
    expect(saved).toMatchObject({
      roomId: room.id,
      destinationKey: "10.7951,106.7218",
      motorbikeMin: 14,
      motorbikeKm: 5.4,
      walkingMin: 68,
      computedAt: now,
    });
    expect(saved).toHaveProperty("distanceKm");
    // only routed values are saved
    expect(saved).toMatchObject({
      busMin: null,
      busRoute: null,
      metroMin: null,
      metroStation: null,
    });

    const [second] = await service.commutesFor(room, [DEST_B]);
    expect(second?.motorbike).toMatchObject({ minutes: 14, source: "routing", fromCache: true });
    expect(routing.route).toHaveBeenCalledTimes(1);
  });

  it("3. estimates from the straight-line distance when routing has no answer, and saves nothing", async () => {
    const cache = new MemoryCommuteCacheRepository();
    const save = vi.spyOn(cache, "save");
    const service = new DefaultCommuteService(routingReturning(null), cache, logger);

    const [commute] = await service.commutesFor(room, [DEST_A]);
    expect(commute?.motorbike).toMatchObject({ minutes: 16, source: "estimate", fromCache: false });
    expect(commute?.walking).toMatchObject({ source: "estimate", fromCache: false });
    expect(save).not.toHaveBeenCalled();
    expect(await cache.find(room.id, "10.7721,106.6604")).toBeNull();
  });

  it("falls back to the estimate when routing fails or times out, and does not throw or save", async () => {
    const cache = new MemoryCommuteCacheRepository();
    const save = vi.spyOn(cache, "save");
    const routing: RoutingClient = {
      route: vi.fn().mockRejectedValue(new ExternalServiceError("routing", "timed out")),
    };
    const [commute] = await new DefaultCommuteService(routing, cache, logger).commutesFor(room, [
      DEST_A,
    ]);
    expect(commute?.motorbike).toMatchObject({ minutes: 16, source: "estimate", fromCache: false });
    expect(save).not.toHaveBeenCalled();
  });

  it("keeps working when the cache cannot be read or written", async () => {
    const cache = brokenCache();
    const [routed] = await new DefaultCommuteService(
      routingReturning(3),
      cache,
      logger,
    ).commutesFor(room, [DEST_A]);
    expect(routed?.motorbike.source).toBe("routing");
    expect(cache.save).toHaveBeenCalledTimes(1); // the failed write was attempted and ignored

    const [estimated] = await new DefaultCommuteService(
      routingReturning(null),
      brokenCache(),
      logger,
    ).commutesFor(room, [DEST_A]);
    expect(estimated?.motorbike.source).toBe("estimate");
  });

  it("never saves an estimate, whichever way the estimate was reached", async () => {
    const cache = new MemoryCommuteCacheRepository();
    const save = vi.spyOn(cache, "save");
    const failing: RoutingClient = { route: vi.fn().mockRejectedValue(new Error("down")) };
    for (const routing of [failing, routingReturning(null)]) {
      await new DefaultCommuteService(routing, cache, logger).commutesForRooms(rooms, [
        DEST_A,
        DEST_B,
      ]);
    }
    expect(save).not.toHaveBeenCalled();
  });
});

describe("commute service results", () => {
  it("returns one commute per destination in order, mixing cached and uncached pairs", async () => {
    const cache = new MemoryCommuteCacheRepository();
    await cache.save(createCachedPair());
    const routing = routingReturning(4.8);
    const service = new DefaultCommuteService(routing, cache, logger);

    const commutes = await service.commutesFor(room, [DEST_A, DEST_B]);
    expect(commutes.map((c) => c.destinationName)).toEqual([DEST_A.name, DEST_B.name]);
    expect(commutes[0]?.motorbike).toMatchObject({ minutes: 17, fromCache: true });
    expect(commutes[1]?.motorbike).toMatchObject({
      minutes: 12,
      fromCache: false,
      source: "routing",
    });
    expect(routing.route).toHaveBeenCalledTimes(1);
    expect(await service.commutesFor(room, [])).toEqual([]);
  });

  it("computes commutes for many rooms keyed by id, and [] without destinations", async () => {
    const service = new DefaultCommuteService(
      routingReturning(null),
      new MemoryCommuteCacheRepository(),
      logger,
    );
    const map = await service.commutesForRooms(rooms, [DEST_A]);
    expect(map.size).toBe(rooms.length);
    expect(map.get(fixtureId(FIXTURE.AC_FASTEST))?.[0]?.motorbike.minutes).toBe(12);
    expect((await service.commutesForRooms(rooms, [])).get(fixtureId(1))).toEqual([]);
  });

  it("marks metro unavailable with null minutes and station when no station is close", async () => {
    const service = new DefaultCommuteService(
      routingReturning(null),
      new MemoryCommuteCacheRepository(),
      logger,
    );
    const [commute] = await service.commutesFor(room, [DEST_A]);
    expect(commute?.metro).toEqual({
      available: false,
      minutes: null,
      station: null,
      source: "estimate",
    });
  });
});
