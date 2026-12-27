import request from "supertest";
import { describe, expect, it } from "vitest";
import type { Room } from "../../domain/room.js";
import {
  DEST_A,
  DEST_B,
  FIXTURE,
  createFixtureRooms,
  fixtureId,
  makeRoom,
} from "../../test-utils/fixtures.js";
import { createTestApp, routingAnswering, type TestAppOptions } from "../../test-utils/test-app.js";

const analyzedBody = {
  budget: 4_000_000,
  filters: { amenities: ["Máy lạnh"] },
  destinations: [DEST_A],
  analyze: true,
};

async function withSearch(body: object, options: TestAppOptions = {}) {
  const test = await createTestApp({ rooms: createFixtureRooms(), ...options });
  const created = await request(test.app).post("/api/v1/searches").send(body);
  return { ...test, created, searchId: created.body.searchId as string };
}

const details = (app: Parameters<typeof request>[0], roomId: string, searchId?: string) =>
  request(app)
    .get(`/api/v1/rooms/${roomId}`)
    .query(searchId ? { searchId } : {});

describe("GET /api/v1/rooms/:roomId: public fields", () => {
  it("returns the summary fields plus the details, with image URLs and no trustScore", async () => {
    const room = makeRoom(1, {
      images: [
        { url: "https://img.test/2.jpg", order: 2 },
        { url: "https://img.test/1.jpg", order: 1, publicId: "homie/1" },
      ],
      trustScore: 88,
    });
    const { app } = await createTestApp({ rooms: [room] });
    const response = await details(app, room.id);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      room: {
        id: room.id,
        title: room.title,
        address: room.address,
        district: "Quận 10",
        price: 3_500_000,
        area: 20,
        amenities: ["Máy lạnh", "WC riêng"],
        rules: [],
        images: ["https://img.test/1.jpg", "https://img.test/2.jpg"],
        lat: room.location.lat,
        lng: room.location.lng,
        status: "AVAILABLE",
        dimensions: room.dimensions,
        roomType: "PHONG_TRO",
        fees: room.fees,
        depositMonths: room.depositMonths,
        pros: room.pros,
        cons: room.cons,
        host: room.host,
        source: room.source,
        updatedAt: room.updatedAt.toISOString(),
      },
    });
    expect(JSON.stringify(response.body)).not.toContain("trustScore");
    expect(response.body).not.toHaveProperty("commutes");
    expect(response.body).not.toHaveProperty("evaluation");
  });

  it("keeps 0 (free) and null (unknown) fees apart", async () => {
    const room = makeRoom(1, {
      fees: { electricity: 3800, water: null, internet: 0, parking: null },
    });
    const { app } = await createTestApp({ rooms: [room] });
    const response = await details(app, room.id);
    expect(response.body.room.fees).toEqual({
      electricity: 3800,
      water: null,
      internet: 0,
      parking: null,
    });
  });

  it("never exposes internal fields", async () => {
    const { app } = await createTestApp({ rooms: createFixtureRooms() });
    const response = await details(app, fixtureId(FIXTURE.AC_FASTEST));
    for (const hidden of [
      "_id",
      "__v",
      "noiseScore",
      "trafficScore",
      "location",
      "createdAt",
      "trustScore",
    ]) {
      expect(response.body.room).not.toHaveProperty(hidden);
    }
  });
});

describe("GET /api/v1/rooms/:roomId: with a searchId", () => {
  it("returns the saved commutes and evaluation of a room in the results, without calling routing", async () => {
    const routing = routingAnswering(4.8);
    const { app, created, searchId } = await withSearch(analyzedBody, { clients: { routing } });
    const callsAfterSearch = routing.distances.mock.calls.length;
    const saved = created.body.results[1];

    const response = await details(app, saved.room.id, searchId);
    expect(response.status).toBe(200);
    expect(response.body.commutes).toEqual(saved.commutes);
    expect(response.body.evaluation).toEqual(saved.evaluation);
    expect(routing.distances).toHaveBeenCalledTimes(callsAfterSearch);
  });

  it("returns the saved values of a near match", async () => {
    const { app, created, searchId } = await withSearch(analyzedBody);
    const near = created.body.nearMatches[0];
    expect(near.room.id).toBe(fixtureId(FIXTURE.NEAR));
    const response = await details(app, near.room.id, searchId);
    expect(response.body.evaluation).toEqual(near.evaluation);
    expect(response.body.commutes).toEqual(near.commutes);
  });

  it("calculates a room that is not in the saved results with the search destinations", async () => {
    // the room without an air conditioner is filtered out of the search, but can still be opened
    const { app, created, searchId } = await withSearch({
      ...analyzedBody,
      destinations: [DEST_A, DEST_B],
    });
    expect(created.body.results.map((r: { room: { id: string } }) => r.room.id)).not.toContain(
      fixtureId(FIXTURE.NO_AC),
    );
    const response = await details(app, fixtureId(FIXTURE.NO_AC), searchId);
    expect(response.status).toBe(200);
    expect(
      response.body.commutes.map((c: { destinationName: string }) => c.destinationName),
    ).toEqual([DEST_A.name, DEST_B.name]);
    expect(response.body.commutes[0].motorbike.minutes).toBe(3);
    expect(response.body.evaluation.total).toEqual(expect.any(Number));
    expect(response.body.evaluation.criteria).toHaveLength(4);
  });

  it("uses routing for a room that is not in the snapshot when it answers", async () => {
    const { app, searchId } = await withSearch(analyzedBody, {
      clients: { routing: routingAnswering(4.8) },
    });
    const response = await details(app, fixtureId(FIXTURE.NO_AC), searchId);
    expect(response.body.commutes[0].motorbike).toMatchObject({ source: "routing", minutes: 12 });
  });

  it("returns evaluation null when the search was not analyzed", async () => {
    const { app, created, searchId } = await withSearch({ ...analyzedBody, analyze: false });
    const inResults = await details(app, created.body.results[0].room.id, searchId);
    expect(inResults.body.evaluation).toBeNull();
    expect(inResults.body.commutes).toHaveLength(1);
    const outside = await details(app, fixtureId(FIXTURE.NO_AC), searchId);
    expect(outside.body).toHaveProperty("evaluation", null);
    expect(outside.body.commutes).toHaveLength(1);
  });

  it("returns commutes [] and evaluation null when the search has no destination", async () => {
    const { app, searchId } = await withSearch({ ...analyzedBody, destinations: [] });
    const response = await details(app, fixtureId(FIXTURE.AC_FASTEST), searchId);
    expect(response.body.commutes).toEqual([]);
    expect(response.body.evaluation).toBeNull();
  });

  it("shows the commutes of the latest destinations after a PUT", async () => {
    const { app, searchId } = await withSearch(analyzedBody);
    await request(app)
      .put(`/api/v1/searches/${searchId}/destinations`)
      .send({ destinations: [DEST_B] });
    const response = await details(app, fixtureId(FIXTURE.AC_FASTEST), searchId);
    expect(response.body.commutes[0].destinationName).toBe(DEST_B.name);
  });
});

describe("GET /api/v1/rooms/:roomId: errors", () => {
  it("404 NOT_FOUND for an unknown or malformed room id", async () => {
    const { app } = await createTestApp({ rooms: createFixtureRooms() });
    for (const id of ["f".repeat(24), "not-an-id"]) {
      const response = await details(app, id);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    }
  });

  it("404 for a REMOVED room, with or without a searchId", async () => {
    const { app, searchId } = await withSearch(analyzedBody);
    expect((await details(app, fixtureId(FIXTURE.REMOVED))).status).toBe(404);
    expect((await details(app, fixtureId(FIXTURE.REMOVED), searchId)).status).toBe(404);
  });

  it("404 for an unknown searchId", async () => {
    const { app } = await createTestApp({ rooms: createFixtureRooms() });
    const response = await details(app, fixtureId(FIXTURE.AC_FASTEST), "f".repeat(24));
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("410 ROOM_RENTED for a RENTED room, with or without a searchId", async () => {
    const { app, searchId } = await withSearch(analyzedBody);
    for (const id of [undefined, searchId]) {
      const response = await details(app, fixtureId(FIXTURE.RENTED), id);
      expect(response.status).toBe(410);
      expect(response.body.error.code).toBe("ROOM_RENTED");
    }
  });

  it("410 when a room is rented after it was saved in a search", async () => {
    const { app, repositories, created, searchId } = await withSearch(analyzedBody);
    const id = created.body.results[0].room.id as string;
    const room = (await repositories.rooms.findById(id)) as Room;
    room.status = "RENTED";
    const response = await details(app, id, searchId);
    expect(response.status).toBe(410);
    expect(response.body.error.code).toBe("ROOM_RENTED");
  });
});
