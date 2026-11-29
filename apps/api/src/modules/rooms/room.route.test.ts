import request from "supertest";
import { describe, expect, it } from "vitest";
import { rid } from "../../test-utils/ids.js";
import { createTestApp, routingAnswering, routingFailing } from "../../test-utils/test-app.js";

/** Room 1 of the seed, and ĐH Bách Khoa. */
const ROOM = { lat: 10.7742, lng: 106.6665 };
const TO = { lat: 10.7721, lng: 106.6604 };
const url = (roomId: string, query: string) => `/api/v1/rooms/${roomId}/route?${query}`;
const query = (mode: string, to = TO) => `lat=${to.lat}&lng=${to.lng}&mode=${mode}`;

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
