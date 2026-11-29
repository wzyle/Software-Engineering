import request from "supertest";
import { describe, expect, it } from "vitest";
import { rid } from "../../test-utils/ids.js";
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
    ["routed walks", () => routingAnswering(4, 0.6)],
    ["estimated walks", () => routingFailing()],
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

  it("uses the foot route for the walks, and a straight line without one", async () => {
    const routing = routingAnswering(4, 0.6);
    const routed = await createTestApp({ clients: { routing } });
    const withRoute = (await metro(routed.app)).body as RoomRouteResponse;
    expect(routing.route.mock.calls.map(([, , mode]) => mode)).toEqual(["walking", "walking"]);
    // 0.6 km at 4.8 km/h is 7.5 minutes
    expect(withRoute.legs?.[0]?.minutes).toBe(8);

    const offline = await createTestApp();
    const straight = (await metro(offline.app)).body as RoomRouteResponse;
    expect(straight.legs?.[0]?.geometry).toHaveLength(2);
    expect(straight.legs?.[2]?.geometry).toHaveLength(2);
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
