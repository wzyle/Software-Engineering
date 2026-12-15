import request from "supertest";
import { expect, it } from "vitest";
import { fixtureId, makeRoom } from "../../test-utils/fixtures.js";
import { createTestApp } from "../../test-utils/test-app.js";

async function setup() {
  const rooms = [1, 2, 3, 4, 5, 6].map((n) => makeRoom(n, { trustScore: 80 }));
  const { app, repositories } = await createTestApp({ rooms });
  const api = request(app);
  const signIn = async (name: string) => {
    const { body } = await api
      .post("/api/v1/auth/register")
      .send({
        fullName: name,
        email: name + "@example.test",
        role: "ROOM_SEEKER",
        password: "Example8",
        passwordConfirmation: "Example8",
      })
      .expect(201);
    return "Bearer " + body.accessToken;
  };
  return { api, rooms, repositories, signIn };
}
const saved = "/api/v1/me/saved-rooms";
const room = "/api/v1/rooms/" + fixtureId(1);
it("UC2.7 opens public details without exposing the internal ranking score", async () => {
  const { api } = await setup();
  const { body } = await api.get(room).expect(200);
  expect(body.room.id).toBe(fixtureId(1));
  expect(body.room).not.toHaveProperty("trustScore");
  await api.get("/api/v1/rooms/" + "a".repeat(101)).expect(400);
  await api.get("/api/v1/rooms/" + fixtureId(12)).expect(404);
});
it("UC2.9 and UC2.10 isolate saved rooms and tolerate a repeated save", async () => {
  const { api, signIn } = await setup();
  const a = await signIn("an"),
    b = await signIn("binh");
  const url = saved + "/" + fixtureId(1);
  await api.put(url).expect(401);
  for (let i = 0; i < 2; i++) await api.put(url).set("Authorization", a).expect(204);
  const list = async (token: string) =>
    (await api.get(saved).set("Authorization", token).expect(200)).body.items;
  expect(await list(a)).toMatchObject([{ roomId: fixtureId(1) }]);
  expect(await list(b)).toEqual([]);
  await api.delete(url).set("Authorization", a).expect(204);
  expect(await list(a)).toEqual([]);
});
it("UC2.15 charges one penalty per accepted report and stops at five", async () => {
  const { api, signIn, repositories } = await setup();
  const token = await signIn("an");
  const report = (n: number) =>
    api
      .post("/api/v1/rooms/" + fixtureId(n) + "/reports")
      .set("Authorization", token)
      .send({ reason: "Thông tin sai" });
  await report(1).expect(201);
  await report(1).expect(409);
  expect((await repositories.rooms.findById(fixtureId(1)))?.trustScore).toBe(79);
  for (const n of [2, 3, 4, 5]) await report(n).expect(201);
  await report(6).expect(429);
  expect((await repositories.rooms.findById(fixtureId(6)))?.trustScore).toBe(80);
});
