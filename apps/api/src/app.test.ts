import { Router } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { AppError } from "./common/errors.js";
import { createLogger } from "./common/logger.js";

function buildApp() {
  const apiRouter = Router();
  apiRouter.post("/echo", (req, res) => {
    res.json(req.body);
  });
  apiRouter.get("/boom", () => {
    throw new Error("secret internal detail");
  });
  apiRouter.get("/missing", () => {
    throw AppError.notFound("nothing here");
  });
  return createApp({
    logger: createLogger("silent"),
    corsOrigins: ["http://localhost:5173"],
    apiRouter,
  });
}

describe("app skeleton", () => {
  it("keeps GET /health working", async () => {
    const response = await request(buildApp()).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns the contract error body with 404 for unknown routes", async () => {
    const response = await request(buildApp()).get("/api/v1/nope");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(typeof response.body.error.message).toBe("string");
  });

  it("returns 400 for invalid JSON", async () => {
    const response = await request(buildApp())
      .post("/api/v1/echo")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 for a body over the size limit", async () => {
    const response = await request(buildApp())
      .post("/api/v1/echo")
      .send({ text: "x".repeat(200_000) });
    expect(response.status).toBe(400);
  });

  it("maps AppError to its status and hides internals of unexpected errors", async () => {
    const app = buildApp();
    const missing = await request(app).get("/api/v1/missing");
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: { code: "NOT_FOUND", message: "nothing here" } });

    const boom = await request(app).get("/api/v1/boom");
    expect(boom.status).toBe(500);
    expect(JSON.stringify(boom.body)).not.toContain("secret internal detail");
    expect(boom.body.error.code).toBe("INTERNAL_ERROR");
  });

  it("sets security headers and does not advertise Express", async () => {
    const response = await request(buildApp()).get("/health");
    expect(response.headers["x-powered-by"]).toBeUndefined();
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });
});
