import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  DEST_A,
  DEST_B,
  FIXTURE,
  createFixtureRooms,
  fixtureId,
} from "../../test-utils/fixtures.js";
import { createTestApp, type TestApp } from "../../test-utils/test-app.js";

/** A destination as a client may send it: priority left out. */
const withoutPriority = (destination: typeof DEST_A) => ({
  name: destination.name,
  address: destination.address,
  lat: destination.lat,
  lng: destination.lng,
});

const body = (destinations: unknown[]) => ({
  budget: 4_000_000,
  filters: { amenities: ["Máy lạnh"] },
  destinations,
  analyze: true,
});

async function setup() {
  return createTestApp({ rooms: createFixtureRooms() });
}

const post = (app: TestApp["app"], payload: unknown) =>
  request(app)
    .post("/api/v1/searches")
    .send(payload as object);

const put = (app: TestApp["app"], searchId: string, destinations: unknown[]) =>
  request(app).put(`/api/v1/searches/${searchId}/destinations`).send({ destinations });

describe("destination priority is optional and defaults to 1", () => {
  it("POST: a destination without priority gets 1 in the response, the snapshot and GET", async () => {
    const { app, repositories } = await setup();
    const created = await post(app, body([withoutPriority(DEST_A)]));
    expect(created.status).toBe(201);
    expect(created.body.destinations[0].priority).toBe(1);

    const saved = await repositories.searches.findById(created.body.searchId);
    expect(saved?.destinations[0]?.priority).toBe(1);

    const fetched = await request(app).get(`/api/v1/searches/${created.body.searchId}`);
    expect(fetched.body.destinations[0].priority).toBe(1);
  });

  it("mixed priorities: 3 and missing give weights 3 and 1 in the saved snapshot", async () => {
    const { app, repositories } = await setup();
    const created = await post(app, body([DEST_A, withoutPriority(DEST_B)]));
    expect(created.status).toBe(201);
    expect(created.body.destinations.map((d: { priority: number }) => d.priority)).toEqual([3, 1]);
    const saved = await repositories.searches.findById(created.body.searchId);
    expect(saved?.destinations.map((d) => d.priority)).toEqual([3, 1]);
  });

  it("mixed priorities: the weighted average uses 3 and 1, not equal weights", async () => {
    const { app } = await setup();
    const created = await post(app, body([DEST_A, withoutPriority(DEST_B)]));
    const first = created.body.results.find(
      (r: { room: { id: string } }) => r.room.id === fixtureId(FIXTURE.AC_FASTEST),
    );
    const [toA, toB] = first.commutes.map(
      (c: { motorbike: { minutes: number } }) => c.motorbike.minutes,
    );
    const weighted = (3 * toA + 1 * toB) / 4;
    const equal = (toA + toB) / 2;
    expect(Math.round(weighted)).not.toBe(Math.round(equal)); // the test would prove nothing otherwise
    const reason = first.evaluation.criteria.find(
      (c: { key: string }) => c.key === "commute",
    ).reason;
    expect(reason).toBe(`${Math.round(weighted)} phút xe máy trung bình đến 2 điểm đến`);
  });

  it("two destinations without priority weigh the same (plain average)", async () => {
    const { app } = await setup();
    const created = await post(app, body([withoutPriority(DEST_A), withoutPriority(DEST_B)]));
    expect(created.body.destinations.map((d: { priority: number }) => d.priority)).toEqual([1, 1]);
    const first = created.body.results[0];
    const [toA, toB] = first.commutes.map(
      (c: { motorbike: { minutes: number } }) => c.motorbike.minutes,
    );
    const reason = first.evaluation.criteria.find(
      (c: { key: string }) => c.key === "commute",
    ).reason;
    expect(reason).toBe(`${Math.round((toA + toB) / 2)} phút xe máy trung bình đến 2 điểm đến`);
  });

  it("PUT: a destination without priority gets 1 in the response and the saved snapshot", async () => {
    const { app, repositories } = await setup();
    const created = await post(app, body([DEST_A]));
    const { searchId } = created.body;

    const response = await put(app, searchId, [withoutPriority(DEST_B), DEST_A]);
    expect(response.status).toBe(200);
    expect(response.body.destinations.map((d: { priority: number }) => d.priority)).toEqual([1, 3]);
    const saved = await repositories.searches.findById(searchId);
    expect(saved?.destinations.map((d) => d.priority)).toEqual([1, 3]);
    const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
    expect(fetched.body.destinations.map((d: { priority: number }) => d.priority)).toEqual([1, 3]);
  });

  describe("an invalid priority stays 400 VALIDATION_ERROR", () => {
    it.each([
      ["0", 0],
      ["4", 4],
      ["-1", -1],
      ["a decimal", 1.5],
      ["text", "2"],
    ])("on POST for %s", async (_name, priority) => {
      const { app } = await setup();
      const response = await post(app, body([{ ...DEST_A, priority }]));
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });

    it.each([
      ["0", 0],
      ["4", 4],
      ["a decimal", 2.5],
    ])("on PUT for %s, keeping the saved destinations", async (_name, priority) => {
      const { app } = await setup();
      const created = await post(app, body([DEST_A]));
      const response = await put(app, created.body.searchId, [{ ...DEST_B, priority }]);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
      const fetched = await request(app).get(`/api/v1/searches/${created.body.searchId}`);
      expect(fetched.body.destinations).toEqual([DEST_A]);
    });

    it("accepts 1, 2 and 3", async () => {
      const { app } = await setup();
      for (const priority of [1, 2, 3]) {
        const response = await post(app, body([{ ...DEST_A, priority }]));
        expect(response.status).toBe(201);
        expect(response.body.destinations[0].priority).toBe(priority);
      }
    });
  });
});
