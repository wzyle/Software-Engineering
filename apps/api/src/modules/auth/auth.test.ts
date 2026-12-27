import { createHash } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestApp } from "../../test-utils/test-app.js";
import { createFixtureRooms, fixtureId } from "../../test-utils/fixtures.js";
import { MemoryAccounts } from "../../infrastructure/repositories/memory/accounts.js";
import { AuthService } from "./auth.service.js";

const auth = "/api/v1/auth";
const saved = "/api/v1/me/saved-rooms";
const credentials = { email: "user@example.com", password: "demo password1" };
const registration = {
  ...credentials,
  fullName: "  Viết  ",
  email: " USER@Example.COM ",
  role: "ROOM_SEEKER",
  passwordConfirmation: credentials.password,
};
const change = {
  currentPassword: credentials.password,
  newPassword: "new password1",
  passwordConfirmation: "new password1",
};

describe("HM-47 accounts", () => {
  it("requires a real Bearer session on every private route, including logout and password", async () => {
    const { app } = await createTestApp();
    const api = request(app);
    const { body } = await api
      .post(auth + "/register")
      .send(registration)
      .expect(201);
    for (const route of [
      api.post(auth + "/logout"),
      api.patch(auth + "/password").send(change),
      api.get(saved),
      api.put(saved + "/" + fixtureId(1)),
      api.delete(saved + "/" + fixtureId(1)),
      api.get("/api/v1/me/listings"),
    ]) {
      const response = await route.set("X-User-Id", body.user.id).expect(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
    }
    await api
      .get(saved)
      .set("Authorization", "Basic " + body.accessToken)
      .expect(401);
    await api.get(saved).auth(body.accessToken, { type: "bearer" }).expect(200);
  });

  it("protects login and registration responses from caching and never exposes hashes", async () => {
    const { app } = await createTestApp();
    const api = request(app);
    for (const response of [
      await api
        .post(auth + "/register")
        .send(registration)
        .expect(201),
      await api
        .post(auth + "/login")
        .send(credentials)
        .expect(200),
    ]) {
      expect(response.headers["cache-control"]).toBe("no-store");
      expect(Object.keys(response.body).sort()).toEqual(["accessToken", "expiresAt", "user"]);
      expect(Object.keys(response.body.user).sort()).toEqual(["email", "fullName", "id", "role"]);
    }
  });

  it("registers a normalized public user, hashes credentials and rejects duplicates", async () => {
    const {
      app,
      repositories: { accounts },
    } = await createTestApp();
    const { body } = await request(app)
      .post(auth + "/register")
      .send(registration)
      .expect(201);
    expect(body.user).toEqual({
      id: expect.any(String),
      email: credentials.email,
      fullName: "Viết",
      role: "ROOM_SEEKER",
    });
    expect(Buffer.from(body.accessToken, "base64url").length).toBeGreaterThanOrEqual(32);
    const hash = createHash("sha256").update(body.accessToken).digest("hex");
    expect(await accounts.session(hash)).toMatchObject({
      userId: body.user.id,
      revokedAt: null,
      expiresAt: new Date(body.expiresAt),
    });
    expect(await accounts.session(body.accessToken)).toBeNull();
    const account = await accounts.byId(body.user.id);
    expect(account?.passwordHash).toMatch(/^scrypt-/);
    expect(JSON.stringify(account)).not.toContain(credentials.password);
    const duplicate = await request(app)
      .post(auth + "/register")
      .send({ ...registration, email: credentials.email })
      .expect(409);
    expect(duplicate.body.error.code).toBe("EMAIL_IN_USE");
  });

  it("validates role, password, confirmation and required fields", async () => {
    const { app } = await createTestApp();
    for (const fields of [
      { role: "ADMIN" },
      { fullName: " " },
      { password: "short", passwordConfirmation: "short" },
      { passwordConfirmation: "other" },
      { email: undefined },
    ]) {
      await request(app)
        .post(auth + "/register")
        .send({ ...registration, ...fields })
        .expect(400);
    }
  });

  it("uses one credentials error and only logs out the calling session", async () => {
    const { app } = await createTestApp();
    const api = request(app);
    const { body: first } = await api.post(auth + "/register").send(registration);
    for (const fields of [{ email: "unknown@example.com" }, { password: "bad" }]) {
      const { body } = await api
        .post(auth + "/login")
        .send({ ...credentials, ...fields })
        .expect(401);
      expect(body.error.code).toBe("INVALID_CREDENTIALS");
    }
    const { body: second } = await api
      .post(auth + "/login")
      .send(credentials)
      .expect(200);
    expect(first.accessToken).not.toBe(second.accessToken);
    await api
      .post(auth + "/logout")
      .auth(first.accessToken, { type: "bearer" })
      .expect(204);
    await api.get(saved).auth(first.accessToken, { type: "bearer" }).expect(401);
    await api.get(saved).auth(second.accessToken, { type: "bearer" }).expect(200);
    await api.get(saved).set("X-User-Id", first.user.id).expect(401);
  });

  it("keeps all sessions on failure, then invalidates both on password change", async () => {
    const { app } = await createTestApp();
    const api = request(app);
    const { body: first } = await api
      .post(auth + "/register")
      .send({ ...registration, role: "LISTING_PROVIDER" });
    const { body: second } = await api.post(auth + "/login").send(credentials);
    const patch = (fields: object) =>
      api
        .patch(auth + "/password")
        .auth(first.accessToken, { type: "bearer" })
        .send({ ...change, ...fields });
    for (const fields of [
      { currentPassword: "wrong" },
      { newPassword: "short", passwordConfirmation: "short" },
      { newPassword: "OnlyLetters", passwordConfirmation: "OnlyLetters" },
      { newPassword: "12345678", passwordConfirmation: "12345678" },
      { newPassword: credentials.password, passwordConfirmation: credentials.password },
      { passwordConfirmation: "wrong" },
    ]) {
      await patch(fields).expect(400);
    }
    await api.get(saved).auth(second.accessToken, { type: "bearer" }).expect(403);
    await patch({}).expect(204);
    for (const session of [first, second])
      await api
        .post(auth + "/logout")
        .auth(session.accessToken, { type: "bearer" })
        .expect(401);
    await api
      .post(auth + "/login")
      .send(credentials)
      .expect(401);
    await api
      .post(auth + "/login")
      .send({ ...credentials, password: change.newPassword })
      .expect(200);
  }, 30_000); // many password hashes: slow under coverage load

  it("checks expiry without waiting for database cleanup", async () => {
    let clock = new Date();
    const service = new AuthService(
      new MemoryAccounts(),
      () => "user",
      () => clock,
    );
    const session = await service.register({ ...registration, role: "ROOM_SEEKER" });
    clock = new Date(session.expiresAt);
    expect(await service.resolveSession(session.accessToken)).toBeNull();
  });

  it("saves only available rooms for the authenticated seeker and supports retries", async () => {
    const { app } = await createTestApp({ rooms: createFixtureRooms() });
    const api = request(app);
    const { body } = await api.post(auth + "/register").send(registration);
    const token = "Bearer " + body.accessToken;
    const url = saved + "/" + fixtureId(1);
    await api
      .put(saved + "/" + fixtureId(7))
      .set("Authorization", token)
      .expect(410);
    await api
      .put(saved + "/" + fixtureId(8))
      .set("Authorization", token)
      .expect(404);
    for (let i = 0; i < 2; i++) await api.put(url).set("Authorization", token).expect(204);
    const list = await api.get(saved).set("Authorization", token).expect(200);
    expect(list.body.items).toMatchObject([{ roomId: fixtureId(1), status: "AVAILABLE" }]);
    const other = await api
      .post(auth + "/register")
      .send({ ...registration, email: "second@example.com" });
    await api
      .get(saved)
      .auth(other.body.accessToken, { type: "bearer" })
      .expect(200, { items: [] });
    for (let i = 0; i < 2; i++) await api.delete(url).set("Authorization", token).expect(204);
    await api.get(saved).set("Authorization", token).expect(200, { items: [] });
  });
});

it("lists only the signed-in provider's own non-removed listings", async () => {
  const rooms = createFixtureRooms();
  const { app } = await createTestApp({ rooms });
  const api = request(app);
  const url = "/api/v1/me/listings";
  await api.get(url).expect(401);
  const seeker = await api
    .post(auth + "/register")
    .send(registration)
    .expect(201);
  await api.get(url).auth(seeker.body.accessToken, { type: "bearer" }).expect(403);
  const { body } = await api
    .post(auth + "/register")
    .send({ ...registration, email: "provider@example.test", role: "LISTING_PROVIDER" })
    .expect(201);
  const read = () => api.get(url).auth(body.accessToken, { type: "bearer" });
  await read().expect(200, { items: [] });
  rooms[0].providerId = body.user.id;
  rooms[1].providerId = "other";
  rooms[6].providerId = body.user.id;
  rooms[7].providerId = body.user.id;
  const { body: list } = await read().query({ providerId: "other" }).expect(200);
  expect(list.items.map((room: { id: string }) => room.id)).toEqual([fixtureId(1), fixtureId(7)]);
  expect(list.items[0]).not.toHaveProperty("providerId");
});
