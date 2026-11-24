import request from "supertest";
import { describe, expect, it } from "vitest";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import {
  BACH_KHOA,
  BITEXCO,
  IMPORTANCE_MEDIUM,
  KINH_TE,
  createTestApp,
} from "../../test-utils/test-app.js";
import { rid } from "../../test-utils/ids.js";

const DEFAULT_QUERY = "Phòng dưới 4 triệu gần ĐH Bách Khoa, có máy lạnh";

function body(overrides: Record<string, unknown> = {}) {
  return {
    query: DEFAULT_QUERY,
    budget: 4_000_000,
    importance: IMPORTANCE_MEDIUM,
    destinations: [BACH_KHOA],
    ...overrides,
  };
}

const ids = (items: Array<{ room: { id: string } }>) => items.map((item) => item.room.id);

describe("POST /api/v1/searches", () => {
  it("creates a search and returns parsed query, destinations, ranked results and commutes", async () => {
    const { app } = createTestApp();
    const response = await request(app).post("/api/v1/searches").send(body());

    expect(response.status).toBe(201);
    expect(response.body.searchId).toBe("search-1");
    expect(response.body.parsed).toEqual({
      budget: 4_000_000,
      district: [],
      amenities: ["Máy lạnh"],
      roomType: null,
    });
    expect(response.body.destinations).toEqual([BACH_KHOA]);

    // available rooms within budget that have air conditioning (room 12 has none, 7/8/10/11 cost more)
    expect([...ids(response.body.results)].sort()).toEqual([
      rid(1),
      rid(2),
      rid(3),
      rid(4),
      rid(5),
      rid(6),
      rid(9),
    ]);
    const totals = response.body.results.map(
      (r: { evaluation: { total: number } }) => r.evaluation.total,
    );
    expect(totals).toEqual([...totals].sort((a, b) => b - a));

    const first = response.body.results[0];
    expect(first.commutes).toHaveLength(1);
    expect(first.commutes[0]).toMatchObject({
      destinationName: "ĐH Bách Khoa",
      motorbike: { source: "estimate" },
      bus: { source: "estimate" },
    });
    expect(first.evaluation.criteria.map((c: { key: string }) => c.key)).toEqual([
      "budget",
      "commute",
      "quiet",
      "traffic",
    ]);
    expect(first.room).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        title: expect.any(String),
        status: "AVAILABLE",
        images: [],
      }),
    );
  });

  it("does not leak internal fields", async () => {
    const { app } = createTestApp();
    const { body: result } = await request(app).post("/api/v1/searches").send(body());
    const room = result.results[0].room;
    for (const hidden of ["_id", "__v", "noiseScore", "trafficScore", "location", "fees", "host"]) {
      expect(room).not.toHaveProperty(hidden);
    }
  });

  it("puts rooms slightly over budget but much closer into nearMatches", async () => {
    const { app } = createTestApp();
    const { body: result } = await request(app)
      .post("/api/v1/searches")
      .send(body({ destinations: [KINH_TE] }));

    expect(result.nearMatches.map((n: { room: { id: string } }) => n.room.id)).toEqual([
      rid(10),
      rid(7),
    ]);
    expect(result.nearMatches[0]).toMatchObject({ overBudget: 500_000, closerByMinutes: 13 });
    expect(result.nearMatches[1]).toMatchObject({ overBudget: 400_000, closerByMinutes: 10 });
    expect(result.nearMatches[0].evaluation.total).toBe(50);
    expect(result.nearMatches[0].commutes[0].destinationName).toBe(KINH_TE.name);
    expect(ids(result.results)).not.toContain(rid(10));
  });

  it("scores like the prototype (room 4 to ĐH Kinh tế is 85, room 10 is 50)", async () => {
    const { app } = createTestApp();
    const { body: result } = await request(app)
      .post("/api/v1/searches")
      .send(body({ destinations: [KINH_TE] }));
    const room4 = result.results.find((r: { room: { id: string } }) => r.room.id === rid(4));
    expect(room4.evaluation).toMatchObject({ total: 85, label: "Rất phù hợp", criteriaMet: 3 });
    expect(room4.evaluation.criteria[0].reason).toBe(
      "Giá 2.900.000đ, thấp hơn ngân sách 1.100.000đ",
    );
  });

  it("works without destinations: no commutes, no commute criterion, no near matches", async () => {
    const { app } = createTestApp();
    const { body: result } = await request(app)
      .post("/api/v1/searches")
      .send(body({ destinations: [] }));
    expect(result.destinations).toEqual([]);
    expect(result.nearMatches).toEqual([]);
    for (const item of result.results) {
      expect(item.commutes).toEqual([]);
      expect(item.evaluation.criteria.map((c: { key: string }) => c.key)).toEqual([
        "budget",
        "quiet",
        "traffic",
      ]);
    }
  });

  it("treats a missing destinations field like an empty list", async () => {
    const { app } = createTestApp();
    const payload = body();
    delete (payload as { destinations?: unknown }).destinations;
    const response = await request(app).post("/api/v1/searches").send(payload);
    expect(response.status).toBe(201);
    expect(response.body.destinations).toEqual([]);
  });

  it("supports up to 3 destinations and averages minutes weighted by priority", async () => {
    const { app } = createTestApp();
    const response = await request(app)
      .post("/api/v1/searches")
      .send(body({ destinations: [BACH_KHOA, KINH_TE, BITEXCO] }));
    expect(response.status).toBe(201);
    const first = response.body.results[0];
    expect(first.commutes.map((c: { destinationName: string }) => c.destinationName)).toEqual([
      BACH_KHOA.name,
      KINH_TE.name,
      BITEXCO.name,
    ]);
    expect(first.evaluation.criteria[1].reason).toMatch(
      /^\d+ phút xe máy trung bình đến 3 điểm đến$/,
    );
  });

  it("applies district and amenity filters from the query", async () => {
    const { app } = createTestApp();
    const { body: result } = await request(app)
      .post("/api/v1/searches")
      .send(body({ query: "phòng quận 10 có gác" }));
    expect(result.parsed).toMatchObject({ district: ["Quận 10"], amenities: ["Gác lửng"] });
    expect(ids(result.results)).toEqual([rid(1)]);
  });

  it("only returns AVAILABLE rooms", async () => {
    const rooms = createSeedRooms().map((room) =>
      room.id === rid(1)
        ? { ...room, status: "REMOVED" as const }
        : room.id === rid(2)
          ? { ...room, status: "RENTED" as const }
          : room,
    );
    const { app } = createTestApp({ rooms });
    const { body: result } = await request(app).post("/api/v1/searches").send(body());
    expect(ids(result.results)).not.toContain(rid(1));
    expect(ids(result.results)).not.toContain(rid(2));
    expect(result.results.length).toBe(5);
  });

  it("reflects importance in the evaluation", async () => {
    const { app } = createTestApp();
    const high = await request(app)
      .post("/api/v1/searches")
      .send(body({ importance: { ...IMPORTANCE_MEDIUM, budget: "high", commute: "low" } }));
    const criteria = high.body.results[0].evaluation.criteria;
    expect(criteria[0].importance).toBe("high");
    expect(criteria[1].importance).toBe("low");
  });

  describe("400 validation errors", () => {
    const invalid: Array<[string, Record<string, unknown>]> = [
      ["missing query", { query: undefined }],
      ["blank query", { query: "   " }],
      ["missing budget", { budget: undefined }],
      ["negative budget", { budget: -1 }],
      ["budget as text", { budget: "4 triệu" }],
      ["missing importance", { importance: undefined }],
      ["unknown importance level", { importance: { ...IMPORTANCE_MEDIUM, quiet: "very high" } }],
      ["incomplete importance", { importance: { budget: "low" } }],
      ["destination without name", { destinations: [{ ...BACH_KHOA, name: undefined }] }],
      ["destination without lat", { destinations: [{ ...BACH_KHOA, lat: undefined }] }],
      ["destination without lng", { destinations: [{ ...BACH_KHOA, lng: undefined }] }],
      ["destination priority out of range", { destinations: [{ ...BACH_KHOA, priority: 4 }] }],
      ["destinations not a list", { destinations: "ĐH Bách Khoa" }],
    ];

    it.each(invalid)("rejects %s", async (_name, overrides) => {
      const { app } = createTestApp();
      const response = await request(app).post("/api/v1/searches").send(body(overrides));
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
      expect(response.body.error.message).toEqual(expect.any(String));
    });

    it("rejects a body that is not JSON", async () => {
      const { app } = createTestApp();
      const response = await request(app)
        .post("/api/v1/searches")
        .set("Content-Type", "application/json")
        .send("{oops");
      expect(response.status).toBe(400);
    });
  });

  describe("422 unprocessable destinations", () => {
    it("rejects more than 3 destinations", async () => {
      const { app } = createTestApp();
      const response = await request(app)
        .post("/api/v1/searches")
        .send(
          body({ destinations: [BACH_KHOA, KINH_TE, BITEXCO, { ...BACH_KHOA, name: "Thêm" }] }),
        );
      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe("UNPROCESSABLE_ENTITY");
    });

    it("rejects a destination outside Ho Chi Minh City", async () => {
      const { app } = createTestApp();
      const hanoi = {
        name: "Hồ Gươm",
        address: "Hà Nội",
        lat: 21.0285,
        lng: 105.8542,
        priority: 1,
      };
      const response = await request(app)
        .post("/api/v1/searches")
        .send(body({ destinations: [hanoi] }));
      expect(response.status).toBe(422);
      expect(response.body.error.message).toContain("Hồ Gươm");
    });
  });
});

describe("GET /api/v1/searches/:searchId", () => {
  it("returns the same body as the creation response", async () => {
    const { app } = createTestApp();
    const created = await request(app)
      .post("/api/v1/searches")
      .send(body({ destinations: [KINH_TE] }));
    const fetched = await request(app).get(`/api/v1/searches/${created.body.searchId}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body).toEqual(created.body);
  });

  it("returns 404 for an unknown searchId", async () => {
    const { app } = createTestApp();
    const response = await request(app).get("/api/v1/searches/does-not-exist");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("PUT /api/v1/searches/:searchId/destinations", () => {
  async function createSearch(app: ReturnType<typeof createTestApp>["app"]) {
    const response = await request(app)
      .post("/api/v1/searches")
      .send(body({ destinations: [] }));
    return response.body.searchId as string;
  }

  it("replaces the destinations and recalculates commutes and evaluation", async () => {
    const { app } = createTestApp();
    const searchId = await createSearch(app);
    const before = await request(app).get(`/api/v1/searches/${searchId}`);
    expect(before.body.results[0].commutes).toEqual([]);

    const response = await request(app)
      .put(`/api/v1/searches/${searchId}/destinations`)
      .send({ destinations: [KINH_TE] });
    expect(response.status).toBe(200);
    expect(response.body.searchId).toBe(searchId);
    expect(response.body.destinations).toEqual([KINH_TE]);
    expect(response.body.results[0].commutes[0].destinationName).toBe(KINH_TE.name);
    expect(response.body.results[0].evaluation.criteria).toHaveLength(4);
    expect(response.body.nearMatches.length).toBeGreaterThan(0);

    const after = await request(app).get(`/api/v1/searches/${searchId}`);
    expect(after.body).toEqual(response.body);
  });

  it("replaces the previous list instead of adding to it", async () => {
    const { app } = createTestApp();
    const searchId = await createSearch(app);
    await request(app)
      .put(`/api/v1/searches/${searchId}/destinations`)
      .send({ destinations: [BACH_KHOA, KINH_TE] });
    const response = await request(app)
      .put(`/api/v1/searches/${searchId}/destinations`)
      .send({ destinations: [BITEXCO] });
    expect(response.body.destinations.map((d: { name: string }) => d.name)).toEqual([BITEXCO.name]);
    expect(response.body.results[0].commutes).toHaveLength(1);
  });

  it("removes all destinations with an empty list", async () => {
    const { app } = createTestApp();
    const created = await request(app).post("/api/v1/searches").send(body());
    const response = await request(app)
      .put(`/api/v1/searches/${created.body.searchId}/destinations`)
      .send({ destinations: [] });
    expect(response.status).toBe(200);
    expect(response.body.destinations).toEqual([]);
    expect(response.body.nearMatches).toEqual([]);
    expect(response.body.results[0].commutes).toEqual([]);
    expect(response.body.results[0].evaluation.criteria).toHaveLength(3);
  });

  it("returns 404 for an unknown searchId", async () => {
    const { app } = createTestApp();
    const response = await request(app)
      .put("/api/v1/searches/nope/destinations")
      .send({ destinations: [BACH_KHOA] });
    expect(response.status).toBe(404);
  });

  it.each([
    ["name", { ...BACH_KHOA, name: undefined }],
    ["lat", { ...BACH_KHOA, lat: undefined }],
    ["lng", { ...BACH_KHOA, lng: undefined }],
  ])("returns 400 when a destination has no %s", async (_field, destination) => {
    const { app } = createTestApp();
    const searchId = await createSearch(app);
    const response = await request(app)
      .put(`/api/v1/searches/${searchId}/destinations`)
      .send({ destinations: [destination] });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 when the body has no destinations list", async () => {
    const { app } = createTestApp();
    const searchId = await createSearch(app);
    const response = await request(app).put(`/api/v1/searches/${searchId}/destinations`).send({});
    expect(response.status).toBe(400);
  });

  it("returns 422 for a destination outside Ho Chi Minh City", async () => {
    const { app } = createTestApp();
    const searchId = await createSearch(app);
    const danang = { name: "Đà Nẵng", address: "", lat: 16.0544, lng: 108.2022, priority: 1 };
    const response = await request(app)
      .put(`/api/v1/searches/${searchId}/destinations`)
      .send({ destinations: [danang] });
    expect(response.status).toBe(422);
  });

  it("returns 422 for more than 3 destinations and keeps the old list", async () => {
    const { app } = createTestApp();
    const searchId = await createSearch(app);
    const four = [BACH_KHOA, KINH_TE, BITEXCO, { ...BACH_KHOA, name: "Thứ tư" }];
    const response = await request(app)
      .put(`/api/v1/searches/${searchId}/destinations`)
      .send({ destinations: four });
    expect(response.status).toBe(422);
    const after = await request(app).get(`/api/v1/searches/${searchId}`);
    expect(after.body.destinations).toEqual([]);
  });

  it("defaults the priority to 1 and the address to an empty string", async () => {
    const { app } = createTestApp();
    const searchId = await createSearch(app);
    const response = await request(app)
      .put(`/api/v1/searches/${searchId}/destinations`)
      .send({ destinations: [{ name: "Chợ", lat: 10.77, lng: 106.69 }] });
    expect(response.body.destinations).toEqual([
      { name: "Chợ", address: "", lat: 10.77, lng: 106.69, priority: 1 },
    ]);
  });
});
