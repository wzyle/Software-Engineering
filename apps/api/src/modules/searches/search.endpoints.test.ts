import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  DEST_A,
  DEST_B,
  FIXTURE,
  createFixtureRooms,
  fixtureId,
  makeRoom,
} from "../../test-utils/fixtures.js";
import { createTestApp, type TestApp } from "../../test-utils/test-app.js";

const ids = (items: Array<{ room: { id: string } }>) => items.map((item) => item.room.id);
const fx = fixtureId;

async function fixtureApp(): Promise<TestApp> {
  return createTestApp({ rooms: createFixtureRooms() });
}

function search(app: TestApp["app"], body: unknown) {
  return request(app)
    .post("/api/v1/searches")
    .send(body as object);
}

describe("POST /api/v1/searches: request rules", () => {
  it("accepts a search with only a budget", async () => {
    const { app } = await fixtureApp();
    const response = await search(app, { budget: 4_000_000 });
    expect(response.status).toBe(201);
    expect(response.body.parsed).toEqual({
      budget: 4_000_000,
      priceRange: { min: null, max: 4_000_000, minInclusive: true, maxInclusive: true },
      district: [],
      amenities: [],
      roomType: null,
      minArea: null,
      destinations: [],
    });
  });

  it("accepts a search with only filters", async () => {
    const { app } = await fixtureApp();
    const response = await search(app, { filters: { amenities: ["Máy lạnh"] } });
    expect(response.status).toBe(201);
    expect(ids(response.body.results)).toContain(fx(FIXTURE.NEAR)); // no budget, so no price limit
    expect(ids(response.body.results)).not.toContain(fx(FIXTURE.NO_AC));
  });

  it("accepts a search with only a query", async () => {
    const { app } = await fixtureApp();
    const response = await search(app, { query: "phòng dưới 4 triệu có máy lạnh" });
    expect(response.status).toBe(201);
    expect(response.body.parsed).toEqual({
      budget: 4_000_000,
      priceRange: { min: null, max: 4_000_000, minInclusive: true, maxInclusive: true },
      district: [],
      amenities: ["Máy lạnh"],
      roomType: null,
      minArea: null,
      destinations: [],
    });
    expect(ids(response.body.results)).toEqual([
      fx(FIXTURE.AC_FASTEST),
      fx(FIXTURE.AC_2),
      fx(FIXTURE.AC_3),
      fx(FIXTURE.AC_SLOWEST),
    ]);
  });

  describe("400 VALIDATION_ERROR", () => {
    it.each([
      ["an empty body", {}],
      ["null fields", { query: null, budget: null, filters: null }],
      ["a blank query", { query: "   " }],
      ["empty filters", { filters: {} }],
      ["filters with empty lists", { filters: { districts: [], amenities: [] } }],
      ["budget as text", { budget: "4 triệu" }],
      ["a negative budget", { budget: -1 }],
      ["unknown importance level", { budget: 1_000_000, importance: { quiet: "very high" } }],
      ["analyze as text", { budget: 1_000_000, analyze: "yes" }],
      ["filters as text", { budget: 1_000_000, filters: "Quận 10" }],
      ["a negative minArea", { filters: { minArea: -5 } }],
      [
        "destination without name",
        { budget: 1_000_000, destinations: [{ ...DEST_A, name: undefined }] },
      ],
      [
        "destination without lat",
        { budget: 1_000_000, destinations: [{ ...DEST_A, lat: undefined }] },
      ],
      [
        "destination without lng",
        { budget: 1_000_000, destinations: [{ ...DEST_A, lng: undefined }] },
      ],
      [
        "destination priority out of range",
        { budget: 1_000_000, destinations: [{ ...DEST_A, priority: 4 }] },
      ],
    ])("rejects %s", async (_name, body) => {
      const { app } = await fixtureApp();
      const response = await search(app, body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("rejects a body that is not JSON", async () => {
      const { app } = await fixtureApp();
      const response = await request(app)
        .post("/api/v1/searches")
        .set("Content-Type", "application/json")
        .send("{oops");
      expect(response.status).toBe(400);
    });
  });

  describe("422 errors", () => {
    it("QUERY_NOT_UNDERSTOOD when the text has no budget, filter or usable word", async () => {
      const { app } = await fixtureApp();
      for (const body of [{ query: "xin chào bạn" }, { query: "xin chào", filters: {} }]) {
        const response = await search(app, body);
        expect(response.status).toBe(422);
        expect(response.body.error.code).toBe("QUERY_NOT_UNDERSTOOD");
      }
    });

    it("is not triggered when explicit budget or filters rescue a useless text", async () => {
      const { app } = await fixtureApp();
      expect((await search(app, { query: "xin chào", budget: 4_000_000 })).status).toBe(201);
      expect((await search(app, { query: "xin chào", filters: { minArea: 18 } })).status).toBe(201);
    });

    it("UNPROCESSABLE_ENTITY for more than 3 destinations", async () => {
      const { app } = await fixtureApp();
      const four = [DEST_A, DEST_B, { ...DEST_A, name: "C" }, { ...DEST_A, name: "D" }];
      const response = await search(app, { budget: 4_000_000, destinations: four });
      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe("UNPROCESSABLE_ENTITY");
    });

    it("UNPROCESSABLE_ENTITY for a destination outside Ho Chi Minh City", async () => {
      const { app } = await fixtureApp();
      const hanoi = {
        name: "Hồ Gươm",
        address: "Hà Nội",
        lat: 21.0285,
        lng: 105.8542,
        priority: 1,
      };
      const response = await search(app, { budget: 4_000_000, destinations: [hanoi] });
      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe("UNPROCESSABLE_ENTITY");
      expect(response.body.error.message).toContain("Hồ Gươm");
    });

    it("accepts exactly 3 destinations", async () => {
      const { app } = await fixtureApp();
      const three = [DEST_A, DEST_B, { ...DEST_A, name: "C", priority: 2 }];
      expect((await search(app, { budget: 4_000_000, destinations: three })).status).toBe(201);
    });
  });
});

describe("POST /api/v1/searches: filtering and ordering without analysis", () => {
  it("keeps AVAILABLE rooms within the budget, sorted by price (lowest first), with no scores", async () => {
    const { app } = await fixtureApp();
    const response = await search(app, { budget: 4_000_000, destinations: [DEST_A] });
    expect(response.status).toBe(201);
    expect(response.body.analyzed).toBe(false);
    // RENTED, REMOVED and the 4.4M room are out; the room without AC is in because there is no filter
    expect(ids(response.body.results)).toEqual([
      fx(FIXTURE.AC_FASTEST), // 3.0M
      fx(FIXTURE.AC_2), // 3.2M
      fx(FIXTURE.AC_3), // 3.4M
      fx(FIXTURE.NO_AC), // 3.5M
      fx(FIXTURE.AC_SLOWEST), // 3.6M
    ]);
    for (const item of response.body.results) expect(item.evaluation).toBeNull();
    expect(response.body.nearMatches).toEqual([]);
  });

  it("returns a commute per destination and [] when there is no destination", async () => {
    const { app } = await fixtureApp();
    const withDest = await search(app, { budget: 4_000_000, destinations: [DEST_A, DEST_B] });
    expect(
      withDest.body.results[0].commutes.map((c: { destinationName: string }) => c.destinationName),
    ).toEqual([DEST_A.name, DEST_B.name]);
    const without = await search(app, { budget: 4_000_000 });
    for (const item of without.body.results) expect(item.commutes).toEqual([]);
  });

  it("applies the filters: districts, minArea, amenities and roomType", async () => {
    const rooms = [
      makeRoom(1, {
        price: 3_000_000,
        district: "Quận 3",
        area: 30,
        amenities: ["Máy lạnh", "Gác lửng"],
      }),
      makeRoom(2, {
        price: 3_100_000,
        district: "Quận 10",
        area: 30,
        amenities: ["Máy lạnh", "Gác lửng"],
      }),
      makeRoom(3, {
        price: 3_200_000,
        district: "Quận 3",
        area: 15,
        amenities: ["Máy lạnh", "Gác lửng"],
      }),
      makeRoom(4, { price: 3_300_000, district: "Quận 3", area: 30, amenities: ["Máy lạnh"] }),
      makeRoom(5, {
        price: 3_400_000,
        district: "Quận 3",
        area: 30,
        amenities: ["Máy lạnh", "Gác lửng"],
        roomType: "CAN_HO",
      }),
    ];
    const { app } = await createTestApp({ rooms });
    const response = await search(app, {
      filters: {
        districts: ["quận 3"],
        minArea: 20,
        amenities: ["Máy lạnh", "Gác lửng"],
        roomType: "PHONG_TRO",
      },
    });
    expect(ids(response.body.results)).toEqual([fixtureId(1)]);
  });

  it("returns nothing, not an error, when no room matches", async () => {
    const { app } = await fixtureApp();
    const response = await search(app, { budget: 1_000_000 });
    expect(response.status).toBe(201);
    expect(response.body.results).toEqual([]);
  });

  it("breaks price ties by room id", async () => {
    const rooms = [
      makeRoom(3, { price: 3_000_000 }),
      makeRoom(1, { price: 3_000_000 }),
      makeRoom(2, { price: 3_000_000 }),
    ];
    const { app } = await createTestApp({ rooms });
    const response = await search(app, { budget: 4_000_000 });
    expect(ids(response.body.results)).toEqual([fixtureId(1), fixtureId(2), fixtureId(3)]);
  });

  it("only returns AVAILABLE rooms", async () => {
    const { app } = await fixtureApp();
    const response = await search(app, { budget: 10_000_000 });
    expect(ids(response.body.results)).not.toContain(fx(FIXTURE.RENTED));
    expect(ids(response.body.results)).not.toContain(fx(FIXTURE.REMOVED));
  });

  it("returns the room summary without internal fields", async () => {
    const { app } = await fixtureApp();
    const response = await search(app, { budget: 4_000_000 });
    const room = response.body.results[0].room;
    expect(room).toEqual({
      id: fx(FIXTURE.AC_FASTEST),
      title: "Phòng thử nghiệm 1",
      address: "1 Đường thử nghiệm, Quận 10",
      district: "Quận 10",
      price: 3_000_000,
      area: 20,
      amenities: ["Máy lạnh", "WC riêng"],
      images: [],
      lat: expect.any(Number),
      lng: expect.any(Number),
      status: "AVAILABLE",
    });
  });
});

describe("POST /api/v1/searches: explicit values override the query", () => {
  it("uses the explicit budget even when the query states another one", async () => {
    const { app } = await fixtureApp();
    const response = await search(app, { query: "phòng dưới 3 triệu", budget: 4_000_000 });
    expect(response.body.parsed.budget).toBe(4_000_000); // the requested one
    expect(ids(response.body.results)).toContain(fx(FIXTURE.AC_SLOWEST)); // 3.6M is within 4M
  });

  it("uses the budget of the query when there is no explicit one", async () => {
    const { app } = await fixtureApp();
    const response = await search(app, { query: "phòng dưới 3 triệu" });
    expect(ids(response.body.results)).toEqual([fx(FIXTURE.AC_FASTEST)]);
  });

  it("lets explicit filters replace the parsed ones", async () => {
    const rooms = [
      makeRoom(1, { price: 3_000_000, district: "Quận 3", amenities: ["Gác lửng"] }),
      makeRoom(2, { price: 3_100_000, district: "Quận 10", amenities: ["Máy lạnh"] }),
    ];
    const { app } = await createTestApp({ rooms });
    const parsedOnly = await search(app, { query: "quận 10 có máy lạnh" });
    expect(ids(parsedOnly.body.results)).toEqual([fixtureId(2)]);

    const overridden = await search(app, {
      query: "quận 10 có máy lạnh",
      filters: { districts: ["Quận 3"], amenities: ["Gác lửng"] },
    });
    expect(ids(overridden.body.results)).toEqual([fixtureId(1)]);
  });

  it("keeps a parsed filter for fields the request does not set", async () => {
    const rooms = [
      makeRoom(1, { price: 3_000_000, district: "Quận 10", amenities: ["Máy lạnh"], area: 30 }),
      makeRoom(2, { price: 3_100_000, district: "Quận 10", amenities: ["Máy lạnh"], area: 15 }),
      makeRoom(3, { price: 3_200_000, district: "Quận 3", amenities: ["Máy lạnh"], area: 30 }),
    ];
    const { app } = await createTestApp({ rooms });
    const response = await search(app, { query: "quận 10", filters: { minArea: 20 } });
    expect(ids(response.body.results)).toEqual([fixtureId(1)]);
  });
});

describe("trustScore stays internal", () => {
  it("is absent from the create, get and destinations responses", async () => {
    const { app } = await fixtureApp();
    const created = await search(app, { budget: 4_000_000, destinations: [DEST_A], analyze: true });
    const searchId = created.body.searchId as string;
    const fetched = await request(app).get(`/api/v1/searches/${searchId}`);
    const updated = await request(app)
      .put(`/api/v1/searches/${searchId}/destinations`)
      .send({ destinations: [DEST_B] });
    for (const response of [created, fetched, updated]) {
      expect(response.status).toBeLessThan(300);
      expect(JSON.stringify(response.body)).not.toContain("trustScore");
    }
  });
});
