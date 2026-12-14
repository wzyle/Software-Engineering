import request from "supertest";
import { describe, expect, it } from "vitest";
import { createFixtureResolver } from "../../test-utils/fixture-session.js";
import { fixtureId, makeRoom } from "../../test-utils/fixtures.js";
import { createTestApp } from "../../test-utils/test-app.js";

const BASE = "/api/v1/me/saved-rooms";

const resolveSession = createFixtureResolver({
  an: { userId: "u1", role: "ROOM_SEEKER" },
  binh: { userId: "u2", role: "ROOM_SEEKER" },
  owner: { userId: "p1", role: "LISTING_PROVIDER" },
});

async function setup() {
  const rooms = [
    makeRoom(1),
    makeRoom(2),
    makeRoom(3, { status: "RENTED" }),
    makeRoom(4, { status: "REMOVED" }),
  ];
  const test = await createTestApp({ rooms, resolveSession });
  const as = (token: string) => ({
    list: () => request(test.app).get(BASE).auth(token, { type: "bearer" }),
    save: (id: string) => request(test.app).put(`${BASE}/${id}`).auth(token, { type: "bearer" }),
    remove: (id: string) =>
      request(test.app).delete(`${BASE}/${id}`).auth(token, { type: "bearer" }),
  });
  const ids = async (token: string) =>
    (await as(token).list()).body.items.map((item: { roomId: string }) => item.roomId);
  return { ...test, as, ids };
}

describe("saved rooms: who may use it", () => {
  it.each([
    ["get", BASE],
    ["put", `${BASE}/${fixtureId(1)}`],
    ["delete", `${BASE}/${fixtureId(1)}`],
  ] as const)("%s without a session is 401", async (method, path) => {
    const { app } = await setup();
    const response = await request(app)[method](path);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("refuses a listing provider with 403", async () => {
    const { as } = await setup();
    expect((await as("owner").save(fixtureId(1))).status).toBe(403);
  });

  it("does not put the guard on public routes", async () => {
    const { app } = await setup();
    expect((await request(app).get(`/api/v1/rooms/${fixtureId(1)}`)).status).toBe(200);
  });
});

describe("UC2.9 save or unsave a room", () => {
  it("saves once even when asked twice", async () => {
    const { as, ids } = await setup();
    expect((await as("an").save(fixtureId(1))).status).toBe(204);
    expect((await as("an").save(fixtureId(1))).status).toBe(204);
    expect(await ids("an")).toEqual([fixtureId(1)]);
  });

  it.each([
    ["rented", fixtureId(3), 410, "ROOM_RENTED"],
    ["removed", fixtureId(4), 404, "NOT_FOUND"],
    ["unknown", fixtureId(99), 404, "NOT_FOUND"],
  ])("does not save a %s room", async (_name, roomId, status, code) => {
    const { as, ids } = await setup();
    const response = await as("an").save(roomId);
    expect(response.status).toBe(status);
    expect(response.body.error.code).toBe(code);
    expect(await ids("an")).toEqual([]);
  });

  it("removes only the caller's own entry, and can be repeated", async () => {
    const { as, ids } = await setup();
    await as("an").save(fixtureId(1));
    await as("binh").save(fixtureId(1));
    expect((await as("an").remove(fixtureId(1))).status).toBe(204);
    expect((await as("an").remove(fixtureId(1))).status).toBe(204);
    expect(await ids("an")).toEqual([]);
    expect(await ids("binh")).toEqual([fixtureId(1)]);
  });
});

describe("UC2.10 view saved rooms", () => {
  it("is empty at first", async () => {
    const { as } = await setup();
    expect((await as("an").list()).body).toEqual({ items: [] });
  });

  it("lists the newest first, with the card fields only", async () => {
    const { as } = await setup();
    await as("an").save(fixtureId(1));
    await as("an").save(fixtureId(2));
    const { items } = (await as("an").list()).body;
    expect(items.map((item: { roomId: string }) => item.roomId)).toEqual([
      fixtureId(2),
      fixtureId(1),
    ]);
    expect(Object.keys(items[0]).sort()).toEqual(
      ["area", "district", "price", "roomId", "savedAt", "status", "thumbnail", "title"].sort(),
    );
  });

  it("keeps a room that was rented after it was saved", async () => {
    const { as, repositories } = await setup();
    await repositories.savedRooms.save({
      userId: "u1",
      roomId: fixtureId(3),
      savedAt: new Date(),
    });
    const { items } = (await as("an").list()).body;
    expect(items).toMatchObject([{ roomId: fixtureId(3), status: "RENTED" }]);
  });
});
