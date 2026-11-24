import { Router } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createLogger } from "./logger.js";
import { AppError } from "./errors.js";

function appThrowing(error: Error) {
  const apiRouter = Router();
  apiRouter.get("/fail", () => {
    throw error;
  });
  return createApp({ logger: createLogger("silent"), corsOrigins: [], apiRouter });
}

describe("contract error codes and statuses (v0.2)", () => {
  it.each([
    [AppError.validation("bad"), 400, "VALIDATION_ERROR"],
    [AppError.notFound("missing"), 404, "NOT_FOUND"],
    [AppError.roomRented("rented"), 410, "ROOM_RENTED"],
    [AppError.unprocessable("cannot"), 422, "UNPROCESSABLE_ENTITY"],
    [AppError.queryNotUnderstood("what?"), 422, "QUERY_NOT_UNDERSTOOD"],
  ])("maps %s", async (error, status, code) => {
    const response = await request(appThrowing(error)).get("/api/v1/fail");
    expect(response.status).toBe(status);
    expect(response.body).toEqual({ error: { code, message: error.message } });
  });

  it("maps unexpected errors to 500 INTERNAL_ERROR without details", async () => {
    const response = await request(appThrowing(new Error("db password is x"))).get("/api/v1/fail");
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: "INTERNAL_ERROR", message: "Internal server error" },
    });
  });
});
