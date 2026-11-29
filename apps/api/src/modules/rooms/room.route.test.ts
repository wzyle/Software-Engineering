import request from "supertest";
import { describe, expect, it } from "vitest";
import { rid } from "../../test-utils/ids.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import { haversineKm, METRO_STATIONS } from "../commute/geo.js";
import type { RoomRouteResponse } from "./room-route.service.js";
import { createTestApp, routingAnswering, routingFailing } from "../../test-utils/test-app.js";

/** Room 1 of the seed, and ĐH Bách Khoa. */
const ROOM = { lat: 10.7742, lng: 106.6665 };
const TO = { lat: 10.7721, lng: 106.6604 };
const url = (roomId: string, query: string) => `/api/v1/rooms/${roomId}/route?${query}`;
const query = (mode: string, to = TO) => `lat=${to.lat}&lng=${to.lng}&mode=${mode}`;

/** Seed room 5 (24 Võ Văn Ngân) and Ga Phước Long: board at Thủ Đức, ride to Phước Long. */
const PHUOC_LONG = { lat: 10.8210255, lng: 106.758185 };

describe("GET /rooms/:id/route with mode=metro", () => {
  const metro = (app: Parameters<typeof request>[0]) =>
    request(app).get(url(rid(5), query("metro", PHUOC_LONG)));

  /** The Metro minutes of the commute the search saves for the same pair. */
  async function commuteMinutes(app: Parameters<typeof request>[0]) {
    const response = await request(app)
      .post("/api/v1/searches")
      .send({
        budget: 10_000_000,
        destinations: [{ name: "Ga Phước Long", ...PHUOC_LONG }],
      });
    const item = response.body.results.find((r: { room: { id: string } }) => r.room.id === rid(5));
    return item.commutes[0].metro.minutes as number;
  }

  it.each([
    ["routing answers", () => routingAnswering(4, 0.6)],
    ["routing fails", () => routingFailing()],
  ])("gives walk, train, walk with the minutes of the commute (%s)", async (_name, routing) => {
    const { app } = await createTestApp({ clients: { routing: routing() } });
    const response = await metro(app);
    expect(response.status).toBe(200);
    const { legs, minutes, source, geometry } = response.body as RoomRouteResponse;

    expect(source).toBe("estimate");
    expect(legs?.map((leg) => leg.type)).toEqual(["walk", "train", "walk"]);
    expect(legs?.map((leg) => [leg.from.name, leg.to.name])).toEqual([
      ["Phòng rộng gần Làng Đại học", "Ga Thủ Đức"],
      ["Ga Thủ Đức", "Ga Phước Long"],
      ["Ga Phước Long", null],
    ]);
    expect(minutes).toBe(await commuteMinutes(app));
    expect(legs?.reduce((sum, leg) => sum + leg.minutes, 0)).toBe(minutes);
    // Thủ Đức, Bình Thái, Phước Long: the train goes through every station, in travel order
    expect(legs?.[1]?.geometry).toHaveLength(3);
    expect(legs?.[1]?.geometry[0]?.[0]).toBeGreaterThan(legs?.[1]?.geometry[2]?.[0] ?? 99);
    expect(geometry).toEqual(legs?.flatMap((leg) => leg.geometry));
  });

  it("keeps the minutes equal when routing differs between the search and the route", async () => {
    const routing = routingFailing();
    const { app } = await createTestApp({ clients: { routing } });
    const saved = await commuteMinutes(app);
    routing.route.mockImplementation(routingAnswering(4, 3).route);
    expect((await metro(app)).body.minutes).toBe(saved);
    // 1.35 x straight line: 14 minutes to Ga Thủ Đức, nothing from Ga Phước Long itself
    expect((await metro(app)).body.legs.map((leg: { minutes: number }) => leg.minutes)).toEqual([
      14, 10, 0,
    ]);
  });

  /** A foot service answering with one distance and a recognisable three-point shape. */
  function footRoute(distanceKm: number) {
    const routing = routingAnswering(4);
    routing.route.mockImplementation(async (from, to) => ({
      distanceKm,
      durationMin: 1,
      geometry: [
        [from.lat, from.lng],
        [from.lat, to.lng],
        [to.lat, to.lng],
      ],
    }));
    return routing;
  }

  /** Straight line from seed room 5 to Ga Thủ Đức. */
  const STRAIGHT_KM = haversineKm(
    createSeedRooms()[4]?.location ?? { lat: 0, lng: 0 },
    METRO_STATIONS.find((s) => s.name === "Thủ Đức") ?? { lat: 0, lng: 0 },
  );

  it.each([
    ["draws the foot route up to 2.5 times the straight line", 2.49, 3],
    ["draws a straight line for a longer detour", 2.51, 2],
  ])("%s", async (_name, factor, points) => {
    const routing = footRoute(STRAIGHT_KM * factor);
    const { app } = await createTestApp({ clients: { routing } });
    const body = (await metro(app)).body as RoomRouteResponse;
    expect(body.legs?.[0]?.geometry).toHaveLength(points);
    // the minutes do not depend on the shape
    expect(body.legs?.[0]?.minutes).toBe(14);
  });

  it("draws a straight line without a foot route", async () => {
    const { app } = await createTestApp();
    const body = (await metro(app)).body as RoomRouteResponse;
    expect(body.legs?.[0]?.geometry).toHaveLength(2);
    expect(body.legs?.[2]?.geometry).toHaveLength(2);
  });

  it.each([
    ["no station is near the room", rid(1), PHUOC_LONG],
    ["both ends use the same station", rid(11), { lat: 10.7719376, lng: 106.6978281 }],
  ])("answers 422 METRO_NOT_AVAILABLE when %s", async (_name, roomId, to) => {
    const routing = routingAnswering(4);
    const { app } = await createTestApp({ clients: { routing } });
    const response = await request(app).get(url(roomId, query("metro", to)));
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("METRO_NOT_AVAILABLE");
    expect(response.body.error.message).toContain("1.3 km");
    expect(routing.route).not.toHaveBeenCalled();
  });

  it("keeps the other errors", async () => {
    const { app } = await createTestApp();
    const status = async (id: string) =>
      (await request(app).get(url(id, query("metro", PHUOC_LONG)))).status;
    expect(await status(rid(14))).toBe(404);
    expect(await status(rid(13))).toBe(410);
  });
});

describe("walking times are at least 3 minutes", () => {
  /** About 100 m from seed room 1. */
  const NEAR = { lat: 10.7751, lng: 106.6665 };

  it.each([
    ["routed", () => ({ routing: routingAnswering(0.1) })],
    ["estimated", () => ({ routing: routingFailing() })],
  ])("in the commute and in the route (%s)", async (_name, clients) => {
    const { app } = await createTestApp({ clients: clients(), rooms: createSeedRooms() });
    const route = await request(app).get(url(rid(1), query("walking", NEAR)));
    expect(route.body.minutes).toBe(3);
    const search = await request(app)
      .post("/api/v1/searches")
      .send({ budget: 10_000_000, destinations: [{ name: "Gần", ...NEAR }] });
    const item = search.body.results.find((r: { room: { id: string } }) => r.room.id === rid(1));
    expect(item.commutes[0].walking.minutes).toBe(3);
  });

  it("does not apply to the walks inside a Metro trip", async () => {
    const { app } = await createTestApp();
    const response = await request(app).get(
      url(rid(5), "lat=10.8210255&lng=106.758185&mode=metro"),
    );
    expect(response.body.legs[2].minutes).toBe(0);
  });
});

describe("GET /rooms/:id/route", () => {
  it("returns the routed distance, Homie's minutes and the shape", async () => {
    const routing = routingAnswering(6, 4);
    const { app } = await createTestApp({ clients: { routing } });

    const ride = await request(app).get(url(rid(1), query("motorbike")));
    expect(ride.status).toBe(200);
    // 6 km at 24 km/h, not the 10 minutes the routing service reports
    expect(ride.body).toEqual({
      distanceKm: 6,
      minutes: 15,
      source: "routing",
      geometry: [
        [ROOM.lat, ROOM.lng],
        [TO.lat, TO.lng],
      ],
    });
    const walk = await request(app).get(url(rid(1), query("walking")));
    expect(walk.body).toMatchObject({ distanceKm: 4, minutes: 50, source: "routing" });
    expect(routing.route.mock.calls.map(([, , mode]) => mode)).toEqual(["motorbike", "walking"]);
  });

  it.each([
    ["fails", routingFailing()],
    ["is not configured", undefined],
  ])("answers the straight line as an estimate when routing %s", async (_name, routing) => {
    const { app } = await createTestApp(routing ? { clients: { routing } } : {});
    const response = await request(app).get(url(rid(1), query("motorbike")));
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      distanceKm: 1,
      minutes: 3,
      source: "estimate",
      geometry: [
        [ROOM.lat, ROOM.lng],
        [TO.lat, TO.lng],
      ],
    });
  });

  it.each([
    ["no mode", "lat=10.77&lng=106.66"],
    ["an unknown mode", "lat=10.77&lng=106.66&mode=car"],
    ["no lat", "lng=106.66&mode=walking"],
    ["an empty lng", "lat=10.77&lng=&mode=walking"],
    ["text as lat", "lat=abc&lng=106.66&mode=walking"],
    ["a latitude out of range", "lat=100&lng=106.66&mode=walking"],
    ["a repeated lat", "lat=10.77&lat=10.78&lng=106.66&mode=walking"],
  ])("rejects %s with 400 VALIDATION_ERROR", async (_name, bad) => {
    const { app } = await createTestApp();
    const response = await request(app).get(url(rid(1), bad));
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("answers 404 for an unknown or removed room and 410 for a rented one", async () => {
    const { app } = await createTestApp();
    const status = async (id: string) => (await request(app).get(url(id, query("walking")))).status;
    expect(await status("65f0c0de0000000000000999")).toBe(404);
    expect(await status(rid(14))).toBe(404);
    expect(await status(rid(13))).toBe(410);
  });

  it("answers 422 for a destination outside Ho Chi Minh City, without asking routing", async () => {
    const routing = routingAnswering(5);
    const { app } = await createTestApp({ clients: { routing } });
    const hanoi = { lat: 21.0285, lng: 105.8542 };
    const response = await request(app).get(url(rid(1), query("motorbike", hanoi)));
    expect(response.status).toBe(422);
    expect(routing.route).not.toHaveBeenCalled();
  });
});
