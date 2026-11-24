import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../../common/logger.js";
import { ExternalServiceError } from "../../common/http.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import type { Destination } from "../../domain/search.js";
import type { RoutingClient } from "../../infrastructure/clients/routing.client.js";
import type { CommuteCacheRepository } from "../../infrastructure/repositories/commute-cache.repository.js";
import { MemoryCommuteCacheRepository } from "../../infrastructure/repositories/memory/memory-commute-cache.repository.js";
import { DefaultCommuteService } from "./commute.service.js";
import { rid } from "../../test-utils/ids.js";

const room = (() => {
  const found = createSeedRooms()[0];
  if (!found) throw new Error("seed missing");
  return found;
})();
const destination: Destination = {
  name: "ĐH Kinh tế TP.HCM",
  address: "59C Nguyễn Đình Chiểu, Quận 3",
  lat: 10.7835,
  lng: 106.695,
  priority: 2,
};
const logger = createLogger("silent");

function routingReturning(distanceKm: number | null): RoutingClient {
  return { route: vi.fn().mockResolvedValue(distanceKm === null ? null : { distanceKm }) };
}

describe("DefaultCommuteService", () => {
  it("returns estimates tagged 'estimate' when routing does not answer", async () => {
    const service = new DefaultCommuteService(
      routingReturning(null),
      new MemoryCommuteCacheRepository(),
      logger,
    );
    const [commute] = await service.commutesFor(room, [destination]);
    expect(commute?.destinationName).toBe(destination.name);
    expect(commute?.motorbike.source).toBe("estimate");
    expect(commute?.walking.source).toBe("estimate");
  });

  it("tags the motorbike leg 'routing' only when the routing service answered, and caches it", async () => {
    const routing = routingReturning(5.4);
    const cache = new MemoryCommuteCacheRepository();
    const service = new DefaultCommuteService(
      routing,
      cache,
      logger,
      () => new Date("2026-11-24T00:00:00Z"),
    );

    const [first] = await service.commutesFor(room, [destination]);
    expect(first?.motorbike).toEqual({ minutes: 14, km: 5.4, source: "routing" });
    expect(first?.walking.source).toBe("estimate");
    expect(await cache.find(room.id, "10.7835,106.6950")).toMatchObject({
      motorbikeMin: 14,
      motorbikeKm: 5.4,
    });

    const [second] = await service.commutesFor(room, [destination]);
    expect(second).toEqual(first);
    expect(routing.route).toHaveBeenCalledTimes(1);
  });

  it("falls back to the estimate when routing fails, without throwing", async () => {
    const routing: RoutingClient = {
      route: vi.fn().mockRejectedValue(new ExternalServiceError("routing", "timed out")),
    };
    const service = new DefaultCommuteService(routing, new MemoryCommuteCacheRepository(), logger);
    const [commute] = await service.commutesFor(room, [destination]);
    expect(commute?.motorbike.source).toBe("estimate");
  });

  it("keeps working when the cache is broken", async () => {
    const broken: CommuteCacheRepository = {
      find: vi.fn().mockRejectedValue(new Error("db down")),
      save: vi.fn().mockRejectedValue(new Error("db down")),
    };
    const service = new DefaultCommuteService(routingReturning(3), broken, logger);
    const [commute] = await service.commutesFor(room, [destination]);
    expect(commute?.motorbike.source).toBe("routing");
  });

  it("returns one commute per destination in order, and nothing without destinations", async () => {
    const service = new DefaultCommuteService(
      routingReturning(null),
      new MemoryCommuteCacheRepository(),
      logger,
    );
    const other = { ...destination, name: "Landmark 81", lat: 10.7951, lng: 106.7218 };
    const commutes = await service.commutesFor(room, [destination, other]);
    expect(commutes.map((c) => c.destinationName)).toEqual([destination.name, "Landmark 81"]);
    expect(await service.commutesFor(room, [])).toEqual([]);
  });

  it("computes commutes for many rooms keyed by id", async () => {
    const service = new DefaultCommuteService(
      routingReturning(null),
      new MemoryCommuteCacheRepository(),
      logger,
    );
    const rooms = createSeedRooms();
    const map = await service.commutesForRooms(rooms, [destination]);
    expect(map.size).toBe(12);
    expect(map.get(rid(4))?.[0]?.destinationName).toBe(destination.name);
    expect((await service.commutesForRooms(rooms, [])).get(rid(1))).toEqual([]);
  });
});
