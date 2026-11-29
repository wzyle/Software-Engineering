import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  DEST_A,
  DEST_B,
  FIXTURE,
  createCachedPair,
  createFixtureRooms,
  fixtureId,
} from "../../test-utils/fixtures.js";
import { createTestApp, routingAnswering, routingFailing } from "../../test-utils/test-app.js";
import { ExternalServiceError } from "../../common/http.js";

interface CommuteDto {
  destinationName: string;
  motorbike: { minutes: number; source: string; fromCache: boolean };
  walking: { source: string; fromCache: boolean };
  bus: { source: string };
}

const body = {
  budget: 4_000_000,
  filters: { amenities: ["Máy lạnh"] },
  destinations: [DEST_A, DEST_B],
};

function commutesOf(
  results: Array<{ room: { id: string }; commutes: CommuteDto[] }>,
  roomNumber: number,
) {
  const item = results.find((r) => r.room.id === fixtureId(roomNumber));
  if (!item) throw new Error(`room ${roomNumber} not in results`);
  return item.commutes;
}

describe("commutes in a search: cache, routing and estimate", () => {
  it("reads the cached pair, routes the uncached ones, and labels every mode", async () => {
    const routing = routingAnswering(4.8);
    const { app } = await createTestApp({
      rooms: createFixtureRooms(),
      clients: { routing },
      cache: [createCachedPair()],
    });
    const response = await request(app).post("/api/v1/searches").send(body);
    expect(response.status).toBe(201);

    const [toA, toB] = commutesOf(response.body.results, FIXTURE.AC_3);
    expect(toA?.motorbike).toMatchObject({ minutes: 17, source: "routing", fromCache: true });
    expect(toB?.motorbike).toMatchObject({ minutes: 12, source: "routing", fromCache: false });
    expect(toB?.walking).toMatchObject({ source: "routing", fromCache: false });
    expect(toA?.bus.source).toBe("estimate");
    // one table per travel mode, whatever the number of rooms (no room is near a station)
    expect(routing.distances).toHaveBeenCalledTimes(2);
  });

  it("serves the routed pairs from the cache on the next search", async () => {
    const routing = routingAnswering(4.8);
    const { app } = await createTestApp({ rooms: createFixtureRooms(), clients: { routing } });
    await request(app).post("/api/v1/searches").send(body);
    expect(routing.distances).toHaveBeenCalledTimes(2);

    const second = await request(app).post("/api/v1/searches").send(body);
    expect(routing.distances).toHaveBeenCalledTimes(2);
    const [toA] = commutesOf(second.body.results, FIXTURE.AC_FASTEST);
    expect(toA?.motorbike).toMatchObject({ source: "routing", fromCache: true });
  });

  it("never answers 429: a refused routing request gives estimates", async () => {
    const routing = routingFailing();
    routing.distances.mockRejectedValue(new ExternalServiceError("routing", "HTTP 429"));
    const { app } = await createTestApp({ rooms: createFixtureRooms(), clients: { routing } });
    const response = await request(app).post("/api/v1/searches").send(body);
    expect(response.status).toBe(201);
    const [toA] = commutesOf(response.body.results, FIXTURE.AC_FASTEST);
    expect(toA?.motorbike.source).toBe("estimate");
    expect(toA?.walking.source).toBe("estimate");
  });

  it("falls back to estimates when routing fails and still answers 201", async () => {
    const { app, repositories } = await createTestApp({
      rooms: createFixtureRooms(),
      clients: { routing: routingFailing() },
    });
    const response = await request(app).post("/api/v1/searches").send(body);
    expect(response.status).toBe(201);
    const [toA] = commutesOf(response.body.results, FIXTURE.AC_FASTEST);
    expect(toA?.motorbike).toMatchObject({ minutes: 12, source: "estimate", fromCache: false });
    expect(toA?.walking).toMatchObject({ source: "estimate", fromCache: false });
    // estimates are never saved
    expect(
      await repositories.commuteCache.find(fixtureId(FIXTURE.AC_FASTEST), "10.7721,106.6604"),
    ).toBeNull();
  });

  it("estimates when no routing service is configured", async () => {
    const { app } = await createTestApp({ rooms: createFixtureRooms() });
    const response = await request(app).post("/api/v1/searches").send(body);
    for (const item of response.body.results as Array<{ commutes: CommuteDto[] }>) {
      for (const commute of item.commutes) {
        expect(commute.motorbike).toMatchObject({ source: "estimate", fromCache: false });
      }
    }
  });
});
