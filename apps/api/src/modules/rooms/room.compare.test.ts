import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { ExternalServiceError } from "../../common/http.js";
import type { GeminiClient } from "../../infrastructure/clients/gemini.client.js";
import {
  DEST_A,
  FIXTURE,
  createFixtureRooms,
  fixtureId,
  makeRoom,
} from "../../test-utils/fixtures.js";
import {
  createTestApp,
  routingAnswering,
  type TestApp,
  type TestAppOptions,
} from "../../test-utils/test-app.js";

const fx = fixtureId;
const searchBody = {
  budget: 4_000_000,
  filters: { amenities: ["Máy lạnh"] },
  destinations: [DEST_A],
  analyze: true,
};

async function setup(body: object = searchBody, options: TestAppOptions = {}) {
  const test = await createTestApp({ rooms: createFixtureRooms(), ...options });
  const created = await request(test.app).post("/api/v1/searches").send(body);
  return { ...test, created, searchId: created.body.searchId as string };
}

const compare = (app: TestApp["app"], body: unknown) =>
  request(app)
    .post("/api/v1/rooms/compare")
    .send(body as object);

const gemini = (generateText: GeminiClient["generateText"]): TestAppOptions => ({
  clients: { gemini: { generateText } },
});

describe("POST /api/v1/rooms/compare: available rooms", () => {
  it("returns the rooms in request order with the saved commutes and evaluation", async () => {
    const { app, created, searchId } = await setup();
    const response = await compare(app, {
      roomIds: [fx(3), fx(1), fx(2)],
      searchId,
    });
    expect(response.status).toBe(200);
    expect(response.body.rooms.map((r: { room: { id: string } }) => r.room.id)).toEqual([
      fx(3),
      fx(1),
      fx(2),
    ]);
    expect(response.body.unavailableRooms).toEqual([]);

    const savedById = new Map(
      created.body.results.map((r: { room: { id: string } }) => [r.room.id, r]),
    );
    for (const item of response.body.rooms) {
      const saved = savedById.get(item.room.id) as { commutes: unknown; evaluation: unknown };
      expect(item.commutes).toEqual(saved.commutes);
      expect(item.evaluation).toEqual(saved.evaluation);
    }
  });

  it("returns the same room object as the details endpoint", async () => {
    const { app, searchId } = await setup();
    const response = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
    const details = await request(app).get(`/api/v1/rooms/${fx(1)}`);
    expect(response.body.rooms[0].room).toEqual(details.body.room);
    expect(response.body.rooms[0].room).toHaveProperty("host");
    expect(response.body.rooms[0].room).toHaveProperty("fees");
  });

  it("accepts exactly 2 and exactly 4 rooms, and rooms from the near matches", async () => {
    const { app, searchId } = await setup();
    for (const roomIds of [
      [fx(1), fx(2)],
      [fx(1), fx(2), fx(3), fx(4)],
      [fx(1), fx(FIXTURE.NEAR)],
    ]) {
      const response = await compare(app, { roomIds, searchId });
      expect(response.status).toBe(200);
      expect(response.body.rooms).toHaveLength(roomIds.length);
    }
  });

  it("does not call routing: it uses the saved snapshot", async () => {
    const routing = routingAnswering(4.8);
    const { app, searchId } = await setup(searchBody, { clients: { routing } });
    const callsAfterSearch = routing.distances.mock.calls.length;
    await compare(app, { roomIds: [fx(1), fx(2)], searchId });
    expect(routing.distances).toHaveBeenCalledTimes(callsAfterSearch);
  });

  it("never returns trustScore", async () => {
    const { app, searchId } = await setup();
    const response = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
    expect(JSON.stringify(response.body)).not.toContain("trustScore");
  });
});

describe("POST /api/v1/rooms/compare: summary", () => {
  it("names the best overall, cheapest and closest room; explanation is null without Gemini", async () => {
    const { app, searchId } = await setup();
    const response = await compare(app, { roomIds: [fx(3), fx(4), fx(1)], searchId });
    // room 1: 3.0M and 12 minutes: cheapest, closest and (equal budget fit) the best score
    expect(response.body.summary).toEqual({
      bestOverall: fx(1),
      bestPrice: fx(1),
      bestCommute: fx(1),
      explanation: null,
    });
  });

  it("separates the winners when they differ", async () => {
    const rooms = [
      makeRoom(1, { price: 2_000_000, minutes: 30 }), // cheapest
      makeRoom(2, { price: 3_900_000, minutes: 5 }), // closest
    ];
    const { app, searchId } = await setup(
      { ...searchBody, filters: { amenities: ["Máy lạnh"] } },
      { rooms },
    );
    const response = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
    expect(response.body.summary).toMatchObject({ bestPrice: fx(1), bestCommute: fx(2) });
    expect(response.body.summary.bestOverall).toEqual(expect.stringMatching(/^[0-9a-f]{24}$/));
  });

  it("breaks ties by the order of roomIds", async () => {
    const rooms = [
      makeRoom(1, { price: 3_000_000, minutes: 10 }),
      makeRoom(2, { price: 3_000_000, minutes: 10 }),
    ];
    const { app, searchId } = await setup(searchBody, { rooms });
    const forward = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
    expect(forward.body.summary).toMatchObject({
      bestOverall: fx(1),
      bestPrice: fx(1),
      bestCommute: fx(1),
    });
    const backward = await compare(app, { roomIds: [fx(2), fx(1)], searchId });
    expect(backward.body.summary).toMatchObject({
      bestOverall: fx(2),
      bestPrice: fx(2),
      bestCommute: fx(2),
    });
  });

  it("has bestOverall null when the search was not analyzed, but still the price and commute winners", async () => {
    const { app, searchId } = await setup({ ...searchBody, analyze: false });
    const response = await compare(app, { roomIds: [fx(2), fx(1)], searchId });
    expect(response.body.rooms.every((r: { evaluation: unknown }) => r.evaluation === null)).toBe(
      true,
    );
    expect(response.body.summary).toEqual({
      bestOverall: null,
      bestPrice: fx(1),
      bestCommute: fx(1),
      explanation: null,
    });
  });

  it("has bestCommute and bestOverall null when the search has no destination", async () => {
    const { app, searchId } = await setup({ ...searchBody, destinations: [] });
    const response = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
    expect(response.body.rooms[0].commutes).toEqual([]);
    expect(response.body.summary).toEqual({
      bestOverall: null,
      bestPrice: fx(1),
      bestCommute: null,
      explanation: null,
    });
  });

  describe("explanation", () => {
    it("is the text written by Gemini", async () => {
      const generateText = vi.fn().mockResolvedValue("  Phòng 1 phù hợp nhất.  ");
      const { app, searchId } = await setup(searchBody, gemini(generateText));
      generateText.mockClear(); // creating the search may also ask Gemini to parse the query
      const response = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
      expect(response.body.summary.explanation).toBe("Phòng 1 phù hợp nhất.");
      expect(generateText).toHaveBeenCalledTimes(1);
    });

    it("is null, not an error, when Gemini fails or times out", async () => {
      const generateText = vi
        .fn()
        .mockRejectedValue(new ExternalServiceError("gemini", "timed out"));
      const { app, searchId } = await setup(searchBody, gemini(generateText));
      const response = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
      expect(response.status).toBe(200);
      expect(response.body.summary.explanation).toBeNull();
      expect(response.body.summary.bestOverall).toBe(fx(1));
    });

    it("is null without asking Gemini when there is no evaluation", async () => {
      const generateText = vi.fn().mockResolvedValue("text");
      const { app, searchId } = await setup(
        { ...searchBody, analyze: false },
        gemini(generateText),
      );
      generateText.mockClear();
      const response = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
      expect(response.body.summary.explanation).toBeNull();
      expect(generateText).not.toHaveBeenCalled();
    });
  });
});

describe("POST /api/v1/rooms/compare: rooms that are no longer available", () => {
  it("moves a room that became RENTED to unavailableRooms and compares the rest", async () => {
    const { app, repositories, searchId } = await setup();
    const rented = await repositories.rooms.findById(fx(2));
    if (!rented) throw new Error("room missing");
    rented.status = "RENTED";

    const response = await compare(app, { roomIds: [fx(1), fx(2), fx(3)], searchId });
    expect(response.status).toBe(200);
    expect(response.body.rooms.map((r: { room: { id: string } }) => r.room.id)).toEqual([
      fx(1),
      fx(3),
    ]);
    expect(response.body.unavailableRooms).toEqual([{ roomId: fx(2), reason: "RENTED" }]);
    expect(response.body.summary).not.toBeNull();
    expect(response.body.summary.bestPrice).toBe(fx(1));
  });

  it("reports REMOVED and NOT_FOUND rooms with their reason", async () => {
    const { app, repositories, searchId } = await setup();
    const removed = await repositories.rooms.findById(fx(2));
    if (!removed) throw new Error("room missing");
    removed.status = "REMOVED";
    const original = repositories.rooms.findByIds.bind(repositories.rooms);
    vi.spyOn(repositories.rooms, "findByIds").mockImplementation(async (ids) =>
      (await original(ids)).filter((room) => room.id !== fx(3)),
    );

    const response = await compare(app, { roomIds: [fx(1), fx(2), fx(3), fx(4)], searchId });
    expect(response.body.rooms.map((r: { room: { id: string } }) => r.room.id)).toEqual([
      fx(1),
      fx(4),
    ]);
    expect(response.body.unavailableRooms).toEqual([
      { roomId: fx(2), reason: "REMOVED" },
      { roomId: fx(3), reason: "NOT_FOUND" },
    ]);
  });

  it("has summary null when fewer than 2 rooms are available", async () => {
    const { app, repositories, searchId } = await setup();
    const rented = await repositories.rooms.findById(fx(2));
    if (!rented) throw new Error("room missing");
    rented.status = "RENTED";

    const one = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
    expect(one.status).toBe(200);
    expect(one.body.rooms).toHaveLength(1);
    expect(one.body.summary).toBeNull();

    const first = await repositories.rooms.findById(fx(1));
    if (!first) throw new Error("room missing");
    first.status = "RENTED";
    const none = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
    expect(none.body.rooms).toEqual([]);
    expect(none.body.unavailableRooms).toHaveLength(2);
    expect(none.body.summary).toBeNull();
  });
});

describe("POST /api/v1/rooms/compare: errors", () => {
  describe("422 UNPROCESSABLE_ENTITY", () => {
    it.each([
      ["no room", []],
      ["one room", [fx(1)]],
      ["five rooms", [fx(1), fx(2), fx(3), fx(4), fx(FIXTURE.NEAR)]],
      ["a repeated id", [fx(1), fx(1)]],
    ])("for %s", async (_name, roomIds) => {
      const { app, searchId } = await setup();
      const response = await compare(app, { roomIds, searchId });
      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe("UNPROCESSABLE_ENTITY");
    });

    it("for an id that is not in the results or near matches of the search", async () => {
      const { app, searchId } = await setup();
      // the room without an air conditioner was filtered out of this search
      for (const outsider of [fx(FIXTURE.NO_AC), fx(FIXTURE.RENTED), "f".repeat(24)]) {
        const response = await compare(app, { roomIds: [fx(1), outsider], searchId });
        expect(response.status).toBe(422);
        expect(response.body.error.message).toContain(outsider);
      }
    });
  });

  describe("400 VALIDATION_ERROR", () => {
    it.each([
      ["missing roomIds", { searchId: "x" }],
      ["roomIds not a list", { roomIds: "1,2", searchId: "x" }],
      ["roomIds with a number", { roomIds: [1, 2], searchId: "x" }],
      ["missing searchId", { roomIds: ["a", "b"] }],
      ["a blank searchId", { roomIds: ["a", "b"], searchId: "" }],
      ["a body that is not an object", ["a", "b"]],
    ])("for %s", async (_name, body) => {
      const { app } = await createTestApp();
      const response = await compare(app, body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("for a body that is not JSON", async () => {
      const { app } = await createTestApp();
      const response = await request(app)
        .post("/api/v1/rooms/compare")
        .set("Content-Type", "application/json")
        .send("{oops");
      expect(response.status).toBe(400);
    });
  });

  it("404 NOT_FOUND for an unknown or malformed searchId", async () => {
    const { app } = await createTestApp({ rooms: createFixtureRooms() });
    for (const searchId of ["f".repeat(24), "nope"]) {
      const response = await compare(app, { roomIds: [fx(1), fx(2)], searchId });
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    }
  });
});
