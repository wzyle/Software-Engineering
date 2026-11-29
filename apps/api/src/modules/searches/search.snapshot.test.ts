import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import {
  DEST_A,
  DEST_B,
  FIXTURE,
  createFixtureRooms,
  fixtureId,
} from "../../test-utils/fixtures.js";
import {
  createTestApp,
  routingAnswering,
  routingFailing,
  type TestApp,
} from "../../test-utils/test-app.js";

interface Item {
  room: { id: string; status?: string };
  commutes: Array<{ destinationName: string; motorbike: { source: string; minutes: number } }>;
  evaluation: { total: number; criteria: Array<{ key: string; reason: string }> } | null;
}

const analyzedBody = {
  budget: 4_000_000,
  filters: { amenities: ["Máy lạnh"] },
  destinations: [DEST_A],
  analyze: true,
};
const plainBody = { ...analyzedBody, analyze: false };

const ids = (items: Array<{ room: { id: string } }>) => items.map((item) => item.room.id);

async function create(options: Parameters<typeof createTestApp>[0], body: object) {
  const test = await createTestApp({ rooms: createFixtureRooms(), ...options });
  const created = await request(test.app).post("/api/v1/searches").send(body);
  return { ...test, created, searchId: created.body.searchId as string };
}

const put = (app: TestApp["app"], searchId: string, body: unknown) =>
  request(app)
    .put(`/api/v1/searches/${searchId}/destinations`)
    .send(body as object);

describe("GET /api/v1/searches/:searchId returns the saved snapshot", () => {
  it.each([
    ["analyzed", analyzedBody],
    ["not analyzed", plainBody],
  ])("returns exactly the creation body for a %s search", async (_name, body) => {
    const { app, created, searchId } = await create({}, body);
    const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body).toEqual(created.body);
  });

  it("does not call routing or recalculate anything", async () => {
    const routing = routingAnswering(4.8);
    const { app, created, searchId } = await create({ clients: { routing } }, analyzedBody);
    const callsAfterCreate = routing.distances.mock.calls.length;
    expect(callsAfterCreate).toBeGreaterThan(0);

    for (let i = 0; i < 3; i++) {
      const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
      expect(fetched.body).toEqual(created.body);
    }
    expect(routing.distances).toHaveBeenCalledTimes(callsAfterCreate);
  });

  it("keeps the same order and scores even if routing would answer differently now", async () => {
    const routing = routingAnswering(4.8);
    const { app, created, searchId } = await create({ clients: { routing } }, analyzedBody);
    // a fresh calculation would now give very different scores
    routing.distances.mockImplementation(async (origins, targets) =>
      origins.map(() => targets.map(() => 50)),
    );
    const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
    expect(ids(fetched.body.results)).toEqual(ids(created.body.results));
    expect(fetched.body.results.map((r: Item) => r.evaluation?.total)).toEqual(
      created.body.results.map((r: Item) => r.evaluation?.total),
    );
  });

  it("keeps the saved items when a room is rented later, showing its live status", async () => {
    const { app, repositories, created, searchId } = await create({}, analyzedBody);
    const first = created.body.results[0] as Item;
    const room = await repositories.rooms.findById(first.room.id);
    if (!room) throw new Error("room missing");
    room.status = "RENTED";

    const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
    expect(ids(fetched.body.results)).toEqual(ids(created.body.results));
    expect(fetched.body.results[0].room.status).toBe("RENTED");
    expect(fetched.body.results[0].evaluation).toEqual(first.evaluation);
  });

  it("returns 404 for an unknown or malformed searchId", async () => {
    const { app } = await createTestApp();
    for (const id of ["f".repeat(24), "does-not-exist"]) {
      const response = await request(app).get(`/api/v1/searches/${id}`);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    }
  });

  it("stores the full snapshot on the searches document", async () => {
    const { repositories, searchId } = await create(
      {},
      { ...analyzedBody, query: "phòng dưới 4 triệu" },
    );
    const saved = await repositories.searches.findById(searchId);
    expect(saved).toMatchObject({
      id: searchId,
      query: "phòng dưới 4 triệu",
      parsed: { budget: 4_000_000 },
      budget: 4_000_000,
      importance: { budget: "medium", commute: "medium", quiet: "medium", traffic: "medium" },
      destinations: [DEST_A],
      analyzed: true,
      filters: { amenities: ["Máy lạnh"], districts: [], minArea: null, roomType: null },
    });
    expect(saved?.results.map((r) => r.roomId)).toEqual([1, 2, 3, 4].map(fixtureId));
    expect(saved?.results[0]).toEqual({
      roomId: fixtureId(1),
      commutes: expect.any(Array),
      evaluation: expect.objectContaining({ total: expect.any(Number) }),
    });
    expect(saved?.nearMatches[0]).toMatchObject({
      roomId: fixtureId(FIXTURE.NEAR),
      overBudget: 400_000,
      closerByMinutes: expect.any(Number),
    });
    expect(saved?.createdAt).toBeInstanceOf(Date);
    expect(saved?.updatedAt).toBeInstanceOf(Date);
  });
});

describe("PUT /api/v1/searches/:searchId/destinations", () => {
  it("replaces the list and saves the new snapshot in the same update", async () => {
    const { app, repositories, searchId } = await create({}, analyzedBody);
    const save = vi.spyOn(repositories.searches, "save");

    const response = await put(app, searchId, { destinations: [DEST_B] });
    expect(response.status).toBe(200);
    expect(response.body.searchId).toBe(searchId);
    expect(response.body.destinations).toEqual([DEST_B]);
    for (const item of response.body.results as Item[]) {
      expect(item.commutes.map((c) => c.destinationName)).toEqual([DEST_B.name]);
    }
    expect(save).toHaveBeenCalledTimes(1);

    const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
    expect(fetched.body).toEqual(response.body);
  });

  it("recalculates commutes, evaluation and near matches when the search is analyzed", async () => {
    const { app, created, searchId } = await create({}, analyzedBody);
    const response = await put(app, searchId, { destinations: [DEST_B] });
    const first = response.body.results[0] as Item;
    expect(first.evaluation?.criteria.find((c) => c.key === "commute")?.reason).toContain(
      DEST_B.name,
    );
    expect(response.body.results.map((r: Item) => r.evaluation?.total)).not.toEqual(
      created.body.results.map((r: Item) => r.evaluation?.total),
    );
    const totals = response.body.results.map((r: Item) => r.evaluation?.total ?? 0);
    expect(totals).toEqual([...totals].sort((a: number, b: number) => b - a));
    expect(response.body.analyzed).toBe(true);
  });

  it("recalculates only the commutes when the search is not analyzed", async () => {
    const { app, created, searchId } = await create({}, plainBody);
    const response = await put(app, searchId, { destinations: [DEST_B, DEST_A] });
    expect(response.status).toBe(200);
    expect(ids(response.body.results)).toEqual(ids(created.body.results)); // same rooms, same order
    for (const item of response.body.results as Item[]) {
      expect(item.evaluation).toBeNull();
      expect(item.commutes.map((c) => c.destinationName)).toEqual([DEST_B.name, DEST_A.name]);
    }
    expect(response.body.nearMatches).toEqual([]);
    expect(response.body.analyzed).toBe(false);
  });

  it("adds commutes to a search that had no destination", async () => {
    const { app, searchId } = await create({}, { budget: 4_000_000, analyze: false });
    const response = await put(app, searchId, { destinations: [DEST_A] });
    expect(response.body.results[0].commutes).toHaveLength(1);
    expect(response.body.results[0].evaluation).toBeNull();
  });

  it("gives an analyzed search an evaluation once a destination is added", async () => {
    const { app, searchId, created } = await create({}, { ...analyzedBody, destinations: [] });
    expect(created.body.results[0].evaluation).toBeNull();
    const response = await put(app, searchId, { destinations: [DEST_A] });
    expect(response.body.results[0].evaluation).not.toBeNull();
    expect(response.body.nearMatches.length).toBeGreaterThan(0);
  });

  it.each([
    ["analyzed", analyzedBody],
    ["not analyzed", plainBody],
  ])("an empty list clears commutes, evaluation and near matches (%s)", async (_name, body) => {
    const { app, searchId } = await create({}, body);
    const response = await put(app, searchId, { destinations: [] });
    expect(response.status).toBe(200);
    expect(response.body.destinations).toEqual([]);
    expect(response.body.nearMatches).toEqual([]);
    expect(response.body.results.length).toBeGreaterThan(0);
    for (const item of response.body.results as Item[]) {
      expect(item.commutes).toEqual([]);
      expect(item.evaluation).toBeNull();
    }
    const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
    expect(fetched.body).toEqual(response.body);
  });

  it("replaces the old list instead of adding to it, and accepts exactly 3", async () => {
    const { app, searchId } = await create({}, analyzedBody);
    const three = [DEST_A, DEST_B, { ...DEST_A, name: "Điểm thứ ba", priority: 2 }];
    const response = await put(app, searchId, { destinations: three });
    expect(response.status).toBe(200);
    expect(response.body.destinations).toHaveLength(3);
    const back = await put(app, searchId, { destinations: [DEST_B] });
    expect(back.body.destinations.map((d: { name: string }) => d.name)).toEqual([DEST_B.name]);
  });

  it("falls back to estimates when routing fails, without failing the request", async () => {
    const { app, searchId } = await create(
      { clients: { routing: routingFailing() } },
      analyzedBody,
    );
    const response = await put(app, searchId, { destinations: [DEST_B] });
    expect(response.status).toBe(200);
    expect(response.body.results[0].commutes[0].motorbike.source).toBe("estimate");
  });

  it("uses routing when it answers", async () => {
    const { app, searchId } = await create(
      { clients: { routing: routingAnswering(4.8) } },
      plainBody,
    );
    const response = await put(app, searchId, { destinations: [DEST_B] });
    expect(response.body.results[0].commutes[0].motorbike).toMatchObject({
      source: "routing",
      minutes: 12,
    });
  });

  it("moves updatedAt forward and keeps createdAt", async () => {
    const { app, repositories, searchId } = await create({}, analyzedBody);
    const before = await repositories.searches.findById(searchId);
    await put(app, searchId, { destinations: [DEST_B] });
    const after = await repositories.searches.findById(searchId);
    expect(after?.createdAt).toEqual(before?.createdAt);
    expect(after && before && after.updatedAt > before.updatedAt).toBe(true);
  });

  describe("errors", () => {
    it.each([
      ["name", { ...DEST_A, name: undefined }],
      ["lat", { ...DEST_A, lat: undefined }],
      ["lng", { ...DEST_A, lng: undefined }],
    ])("400 when a destination has no %s", async (_field, destination) => {
      const { app, searchId } = await create({}, analyzedBody);
      const response = await put(app, searchId, { destinations: [destination] });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("400 when the body has no destinations list", async () => {
      const { app, searchId } = await create({}, analyzedBody);
      expect((await put(app, searchId, {})).status).toBe(400);
    });

    it("404 for an unknown searchId", async () => {
      const { app } = await createTestApp();
      const response = await put(app, "f".repeat(24), { destinations: [DEST_A] });
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("422 for a destination outside Ho Chi Minh City, keeping the saved snapshot", async () => {
      const { app, searchId, created } = await create({}, analyzedBody);
      const danang = { name: "Đà Nẵng", address: "", lat: 16.0544, lng: 108.2022, priority: 1 };
      const response = await put(app, searchId, { destinations: [danang] });
      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe("UNPROCESSABLE_ENTITY");
      const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
      expect(fetched.body).toEqual(created.body);
    });

    it("422 for more than 3 destinations, keeping the saved snapshot", async () => {
      const { app, searchId, created } = await create({}, analyzedBody);
      const four = [DEST_A, DEST_B, { ...DEST_A, name: "C" }, { ...DEST_A, name: "D" }];
      const response = await put(app, searchId, { destinations: four });
      expect(response.status).toBe(422);
      const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
      expect(fetched.body).toEqual(created.body);
    });
  });
});
