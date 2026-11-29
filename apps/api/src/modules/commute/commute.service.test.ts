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
import { routingAnswering, routingFailing } from "../../test-utils/test-app.js";
import { DefaultCommuteService } from "./commute.service.js";
import { haversineKm } from "./geo.js";
import { createSeedData } from "../../data/seed/index.js";

const logger = createLogger("silent");
const rooms = createFixtureRooms();
const room = (() => {
  const found = rooms.find((r) => r.id === fixtureId(FIXTURE.AC_3));
  if (!found) throw new Error("fixture missing");
  return found;
})();

/** Answers every pair with the same distance; null means "no route". */
function routingReturning(distanceKm: number | null) {
  return {
    route: vi.fn<RoutingClient["route"]>().mockResolvedValue(null),
    distances: vi.fn<RoutingClient["distances"]>(async (origins, targets) =>
      origins.map(() => targets.map(() => distanceKm)),
    ),
  } satisfies RoutingClient;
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
    expect(routing.distances).not.toHaveBeenCalled();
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
    // one road table and one walking table; the second lookup asked nothing
    expect(routing.distances.mock.calls.map(([, , mode]) => mode)).toEqual([
      "motorbike",
      "walking",
    ]);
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
    const timedOut = new ExternalServiceError("routing", "timed out");
    const routing: RoutingClient = {
      route: vi.fn().mockRejectedValue(timedOut),
      distances: vi.fn().mockRejectedValue(timedOut),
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
    const failing: RoutingClient = routingFailing();
    for (const routing of [failing, routingReturning(null)]) {
      await new DefaultCommuteService(routing, cache, logger).commutesForRooms(rooms, [
        DEST_A,
        DEST_B,
      ]);
    }
    expect(save).not.toHaveBeenCalled();
  });
});

describe("routed road and walking distances", () => {
  const service = (routing: RoutingClient, cache = new MemoryCommuteCacheRepository()) =>
    new DefaultCommuteService(routing, cache, logger);

  it("uses the road distance for the motorbike and the foot distance for walking", async () => {
    const [commute] = await service(routingAnswering(6, 4)).commutesFor(room, [DEST_A]);
    expect(commute?.motorbike).toMatchObject({ km: 6, minutes: 15, source: "routing" });
    expect(commute?.walking).toMatchObject({ minutes: 50, source: "routing" });
    expect(commute?.bus.source).toBe("estimate");
  });

  it("keeps the 3 minute floor on a short routed ride", async () => {
    const [commute] = await service(routingAnswering(0.4)).commutesFor(room, [DEST_A]);
    expect(commute?.motorbike).toMatchObject({ minutes: 3, source: "routing" });
  });

  it("keeps the routed half and caches nothing when the walking service fails", async () => {
    const routing = routingAnswering(6);
    routing.distances.mockImplementation(async (origins, targets, mode) => {
      if (mode === "walking") throw new Error("foot service down");
      return origins.map(() => targets.map(() => 6));
    });
    const cache = new MemoryCommuteCacheRepository();
    const save = vi.spyOn(cache, "save");
    const [commute] = await service(routing, cache).commutesFor(room, [DEST_A]);
    expect(commute?.motorbike.source).toBe("routing");
    expect(commute?.walking.source).toBe("estimate");
    expect(save).not.toHaveBeenCalled();
  });

  it("asks for many rooms in the same two requests, even with Metro trips", async () => {
    const routing = routingAnswering(4);
    await service(routing).commutesForRooms(rooms, [DEST_A, DEST_B]);
    const modes = routing.distances.mock.calls.map(([, , mode]) => mode);
    expect(modes).toEqual(["motorbike", "walking"]);
    expect(routing.route).not.toHaveBeenCalled();
  });

  it("sends two requests for the whole catalogue and 3 destinations, nearest rooms first", async () => {
    const routing = routingAnswering(4);
    const all = createSeedData().rooms.filter((item) => item.status === "AVAILABLE");
    const station = { name: "Ga Phước Long", address: "", lat: 10.8210255, lng: 106.758185 };
    await service(routing).commutesForRooms(all, [DEST_A, DEST_B, { ...station, priority: 1 }]);
    expect(routing.distances).toHaveBeenCalledTimes(2);

    const [origins = [], targets = []] = routing.distances.mock.calls[0] ?? [];
    const nearest = (point: { lat: number; lng: number }) =>
      Math.min(...targets.map((target) => haversineKm(point, target)));
    expect(origins.map(nearest)).toEqual(origins.map(nearest).sort((a, b) => a - b));
  });

  it("uses estimates for the mode whose request is refused with 429", async () => {
    const routing = routingAnswering(6, 4);
    routing.distances.mockImplementation(async (origins, targets, mode) => {
      if (mode === "walking") throw new ExternalServiceError("routing", "HTTP 429");
      return origins.map(() => targets.map(() => 6));
    });
    const [commute] = await service(routing).commutesFor(room, [DEST_A]);
    expect(commute?.motorbike.source).toBe("routing");
    expect(commute?.walking.source).toBe("estimate");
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
    // only the uncached destination is asked for
    expect(routing.distances.mock.calls[0]?.[1]).toEqual([{ lat: DEST_B.lat, lng: DEST_B.lng }]);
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
