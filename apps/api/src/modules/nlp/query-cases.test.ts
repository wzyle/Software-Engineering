import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type { ParsedQuery } from "../../domain/search.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import type { GeminiClient } from "../../infrastructure/clients/gemini.client.js";
import { createTestApp } from "../../test-utils/test-app.js";
import { EXTRA_QUERY_CASES, QUERY_CASES, type QueryCase } from "./query-cases.js";
import { parseQueryByRules } from "./rule-based-parser.js";

const summarize = (parsed: ParsedQuery): QueryCase["expected"] => ({
  min: parsed.priceRange?.min ?? null,
  max: parsed.budget,
  district: parsed.district,
  amenities: parsed.amenities,
  roomType: parsed.roomType,
  minArea: parsed.minArea ?? null,
  destinations: (parsed.destinations ?? []).map((d) => d.name),
});

describe("rule-based parser on the agreed sentences", () => {
  it.each([...QUERY_CASES, ...EXTRA_QUERY_CASES])("$query", ({ query, expected }) => {
    expect(summarize(parseQueryByRules(query))).toEqual(expected);
  });
});

/** What Gemini is asked to answer for a case (places are returned as written names). */
const geminiAnswer = ({ expected }: QueryCase) =>
  JSON.stringify({
    minPrice: expected.min,
    maxPrice: expected.max,
    districts: expected.district,
    amenities: expected.amenities,
    roomType: expected.roomType,
    minArea: expected.minArea,
    places: expected.destinations,
  });

/** The exact price lists below are checked on the 12 prototype rooms (see full-catalog.test.ts). */
const rooms = createSeedRooms();

/** Prices of the 12 sample rooms, in millions, that each sentence must return in price order. */
const ROOMS: Record<string, number[]> = {
  "phòng trên 3 triệu": [3.2, 3.3, 3.5, 3.6, 3.8, 3.9, 4.3, 4.4, 4.5, 5.2],
  "phòng dưới 4 triệu có máy lạnh": [2.7, 2.9, 3.2, 3.5, 3.6, 3.8, 3.9],
  "phòng từ 3 đến 5 triệu ở quận 10": [3.6, 3.8],
  "phong tro duoi 3 trieu": [2.7, 2.9],
  "phòng dưới 4 triệu gần ĐH Bách Khoa": [2.7, 2.9, 3.2, 3.3, 3.5, 3.6, 3.8, 3.9],
  "phòng trọ khoảng 3tr5 gần ĐH Bách Khoa": [3.2, 3.3, 3.5, 3.6, 3.8, 3.9],
};

describe.each(["rules", "gemini (fake client)"])("POST /searches through %s", (path) => {
  async function app(answer: string) {
    const gemini: GeminiClient | undefined =
      path === "rules" ? undefined : { generateText: vi.fn().mockResolvedValue(answer) };
    return { ...(await createTestApp({ rooms, clients: { gemini } })), gemini };
  }

  it.each(QUERY_CASES)("$query returns the right rooms", async (testCase) => {
    const { app: server, gemini } = await app(geminiAnswer(testCase));
    const response = await request(server).post("/api/v1/searches").send({ query: testCase.query });
    expect(response.status).toBe(201);
    expect(summarize(response.body.parsed)).toEqual(testCase.expected);
    expect(
      response.body.results.map((r: { room: { price: number } }) => r.room.price / 1e6),
    ).toEqual(ROOMS[testCase.query]);
    expect(response.body.destinations.map((d: { name: string }) => d.name)).toEqual(
      testCase.expected.destinations,
    );
    if (gemini) expect(gemini.generateText).toHaveBeenCalledTimes(1);
  });

  it("answers 422 QUERY_NOT_UNDERSTOOD to nonsense", async () => {
    const nonsense = geminiAnswer({
      query: "",
      expected: {
        min: null,
        max: null,
        district: [],
        amenities: [],
        roomType: null,
        minArea: null,
        destinations: [],
      },
    });
    const { app: server } = await app(nonsense);
    const response = await request(server)
      .post("/api/v1/searches")
      .send({ query: "asdfgh qwerty" });
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("QUERY_NOT_UNDERSTOOD");
  });
});

describe("request values win over the query", () => {
  const post = async (body: object) => {
    const { app } = await createTestApp({ rooms });
    return request(app).post("/api/v1/searches").send(body);
  };
  const prices = (body: { results: Array<{ room: { price: number } }> }) =>
    body.results.map((r) => r.room.price / 1e6);

  it("budget replaces the upper bound and keeps the lower bound of the query", async () => {
    const response = await post({ query: "từ 3 đến 5 triệu", budget: 3_500_000 });
    expect(prices(response.body)).toEqual([3.2, 3.3, 3.5]);
  });

  it("drops a lower bound of the query that is above the requested budget", async () => {
    const response = await post({ query: "phòng trên 5 triệu", budget: 3_000_000 });
    expect(prices(response.body)).toEqual([2.7, 2.9]);
  });

  it("accepts priceRange in the request, both ends inclusive", async () => {
    const response = await post({ priceRange: { min: 3_200_000, max: 3_500_000 } });
    expect(response.status).toBe(201);
    expect(prices(response.body)).toEqual([3.2, 3.3, 3.5]);
  });

  it("rejects a lower bound above the budget with 400", async () => {
    const response = await post({ budget: 3_000_000, priceRange: { min: 4_000_000 } });
    expect(response.status).toBe(400);
  });

  it("keeps the lower bound when destinations are replaced on an analyzed search", async () => {
    const { app } = await createTestApp();
    const created = await request(app)
      .post("/api/v1/searches")
      .send({ query: "từ 3 đến 4 triệu gần ĐH Bách Khoa", analyze: true });
    const updated = await request(app)
      .put(`/api/v1/searches/${created.body.searchId}/destinations`)
      .send({ destinations: created.body.destinations });
    const all = [...updated.body.results, ...updated.body.nearMatches];
    expect(all.every((r) => r.room.price >= 3_000_000)).toBe(true);
    expect(
      updated.body.results.every((r: { room: { price: number } }) => r.room.price <= 4e6),
    ).toBe(true);
  });

  it("uses a destination list that was sent, even an empty one", async () => {
    const query = "dưới 4 triệu gần ĐH Bách Khoa";
    expect((await post({ query, destinations: [] })).body.destinations).toEqual([]);
    const own = { name: "Chỗ của tôi", address: "", lat: 10.78, lng: 106.69, priority: 3 };
    const response = await post({ query, destinations: [own] });
    expect(response.body.destinations).toEqual([own]);
    expect(response.body.parsed.destinations).toEqual([
      { name: "ĐH Bách Khoa", lat: 10.7721, lng: 106.6604 },
    ]);
  });

  it("takes at most 3 places from a query", async () => {
    const response = await post({
      query: "gần UIT, ĐH Bách Khoa, công viên Tao Đàn và chợ Bến Thành",
    });
    expect(response.body.destinations).toHaveLength(3);
    expect(response.body.parsed.destinations).toHaveLength(3);
  });
});
