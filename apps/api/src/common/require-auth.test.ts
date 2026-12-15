import { type RequestHandler, Router } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createFixtureResolver } from "../test-utils/fixture-session.js";
import { createLogger } from "./logger.js";
import { requireAuth } from "./require-auth.js";

const router = Router();
const user = { userId: "fixture", role: "ROOM_SEEKER" } as const;
const resolve = createFixtureResolver({ "valid-fixture": user });
const echo: RequestHandler = (_req, res) => {
  res.json(res.locals.auth);
};
router.get("/saved", requireAuth(resolve, "ROOM_SEEKER"), echo);
router.get("/owner", requireAuth(resolve, "LISTING_PROVIDER"), echo);
router.get("/unwired", requireAuth(), echo);
const origin = "https://web.example.test";
const app = createApp({ apiRouter: router, corsOrigins: [origin], logger: createLogger("silent") });
describe("HM-41 authentication boundary", () => {
  it("requires a session for protected routes", async () => {
    await request(app).get("/api/v1/saved").expect(401);
    await request(app).get("/api/v1/saved").set("Authorization", "Bearer expired").expect(401);
    await request(app)
      .get("/api/v1/unwired")
      .set("Authorization", "Bearer valid-fixture")
      .expect(401);
  });
  it("uses the resolver identity and role", async () => {
    await request(app)
      .get("/api/v1/saved")
      .set("Authorization", "Bearer valid-fixture")
      .expect(200, user);
    await request(app)
      .get("/api/v1/owner")
      .set("Authorization", "Bearer valid-fixture")
      .expect(403);
  });
  it("permits the configured web origin to send bearer credentials", async () => {
    const res = await request(app)
      .options("/api/v1/saved")
      .set("Origin", origin)
      .set("Access-Control-Request-Method", "GET")
      .set("Access-Control-Request-Headers", "authorization,content-type")
      .expect(204);
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
    expect(res.headers["access-control-allow-headers"]).toContain("authorization");
    const denied = await request(app)
      .options("/api/v1/saved")
      .set("Origin", "https://other.example.test")
      .set("Access-Control-Request-Method", "GET");
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
