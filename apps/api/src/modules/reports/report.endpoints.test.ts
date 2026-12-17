import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createFixtureResolver } from "../../test-utils/fixture-session.js";
import { fixtureId, makeRoom } from "../../test-utils/fixtures.js";
import { createTestApp } from "../../test-utils/test-app.js";

const resolveSession = createFixtureResolver({
  an: { userId: "u1", role: "ROOM_SEEKER" },
  binh: { userId: "u2", role: "ROOM_SEEKER" },
  owner: { userId: "p1", role: "LISTING_PROVIDER" },
});

async function setup() {
  const rooms = [
    ...[1, 2, 3, 4, 5, 6].map((n) => makeRoom(n, { trustScore: 80 })),
    makeRoom(7, { status: "RENTED" }),
    makeRoom(8, { status: "REMOVED" }),
  ];
  const test = await createTestApp({ rooms, resolveSession });
  const report = (n: number, token = "an", body: object = { reason: "Lừa đảo" }) =>
    request(test.app)
      .post(`/api/v1/rooms/${fixtureId(n)}/reports`)
      .auth(token, { type: "bearer" })
      .send(body);
  const trust = async (n: number) =>
    (await test.repositories.rooms.findById(fixtureId(n)))?.trustScore;
  return { ...test, report, trust };
}

describe("UC2.15 report listing", () => {
  it("accepts a report and lowers trustScore once, without returning it", async () => {
    const { report, trust } = await setup();
    const response = await report(1);
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ reportId: expect.any(String) });
    expect(await trust(1)).toBe(79);
  });

  it("refuses a guest with 401 and a provider with 403", async () => {
    const { app, report } = await setup();
    const guest = await request(app).post(`/api/v1/rooms/${fixtureId(1)}/reports`);
    expect(guest.status).toBe(401);
    expect((await report(1, "owner")).status).toBe(403);
  });

  it.each([
    ["no reason", {}],
    ["a blank reason", { reason: "   " }],
    ["501 characters", { reason: "a".repeat(501) }],
  ])("rejects %s with 400", async (_name, body) => {
    const { report, trust } = await setup();
    expect((await report(1, "an", body)).status).toBe(400);
    expect(await trust(1)).toBe(80);
  });

  it.each([
    ["rented", 7, 410, "ROOM_RENTED"],
    ["removed", 8, 404, "NOT_FOUND"],
    ["unknown", 99, 404, "NOT_FOUND"],
  ])("refuses a %s room", async (_name, n, status, code) => {
    const { report } = await setup();
    const response = await report(n);
    expect(response.status).toBe(status);
    expect(response.body.error.code).toBe(code);
  });

  it.each([
    ["RENTED", 410, "ROOM_RENTED"],
    ["REMOVED", 404, "NOT_FOUND"],
  ] as const)(
    "stores nothing when the room turns %s after the first check",
    async (next, status, code) => {
      const { report, trust, repositories } = await setup();
      const find = repositories.rooms.findById.bind(repositories.rooms);
      vi.spyOn(repositories.rooms, "findById").mockImplementationOnce(async (id) => {
        const room = await find(id);
        if (!room) return null;
        const before = { ...room };
        room.status = next;
        return before;
      });
      const response = await report(1);
      expect(response.status).toBe(status);
      expect(response.body.error.code).toBe(code);
      expect(await trust(1)).toBe(80);
      // The rejected report used none of the quota of 5.
      for (const n of [2, 3, 4, 5, 6]) expect((await report(n)).status).toBe(201);
    },
  );

  it("allows one report per user and room", async () => {
    const { report, trust } = await setup();
    await report(1);
    const again = await report(1);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("DUPLICATE_REPORT");
    expect((await report(1, "binh")).status).toBe(201);
    expect(await trust(1)).toBe(78);
  });

  it("accepts the 5th report and refuses the 6th in 24 hours", async () => {
    const { report, trust } = await setup();
    for (const n of [1, 2, 3, 4, 5]) expect((await report(n)).status).toBe(201);
    const sixth = await report(6);
    expect(sixth.status).toBe(429);
    expect(sixth.body.error.code).toBe("REPORT_LIMIT");
    expect(await trust(6)).toBe(80);
  });

  it("keeps the quota when the requests arrive together", async () => {
    const { report } = await setup();
    const statuses = (await Promise.all([1, 2, 3, 4, 5, 6].map((n) => report(n)))).map(
      (response) => response.status,
    );
    expect(statuses.filter((status) => status === 201)).toHaveLength(5);
    expect(statuses.filter((status) => status === 429)).toHaveLength(1);
  });
});
