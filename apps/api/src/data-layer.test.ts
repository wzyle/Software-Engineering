import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { createLogger } from "./common/logger.js";
import { resolveDemoTarget } from "./config/demo-target.js";
import { createDataLayer, resolveStartupConfig, type MongoOpener } from "./data-layer.js";
import { connectionOptions, describeMongoError } from "./infrastructure/db/connection.js";
import type { Models } from "./infrastructure/db/schemas.js";
import { clearDemoCommuteCache, SeedTargetError } from "./infrastructure/db/seed.js";
import { createContainer } from "./container.js";

const logger = createLogger("silent");
const DEMO_URI = "mongodb+srv://homie_demo:test-only@cluster.example.invalid/";

describe("demo target", () => {
  it.each([
    [{}, "HOMIE_DEMO_MONGODB_URI"],
    [{ HOMIE_DEMO_DB_NAME: "homie_demo_preview" }, "HOMIE_DEMO_PREVIEW_MONGODB_URI"],
    [{ HOMIE_DEMO_DB_NAME: "homie_test" }, "HOMIE_DEMO_DB_NAME"],
    [{ HOMIE_DEMO_MONGODB_URI: "mongodb+srv://homie_demo:<PASSWORD>@x/" }, "placeholder"],
    [{ HOMIE_DEMO_MONGODB_URI: "mongodb://localhost/homie" }, "mongodb+srv://"],
    [{ HOMIE_DEMO_MONGODB_URI: "mongodb+srv://someone:p@x/" }, "homie_demo"],
  ])("explains what is wrong with %o", (env, expected) => {
    const target = resolveDemoTarget(env);
    expect(target.ok).toBe(false);
    expect(target.ok ? "" : target.reason).toContain(expected);
  });

  it("uses homie by default and MONGODB_URI as a fallback for the preview", () => {
    expect(resolveDemoTarget({ HOMIE_DEMO_MONGODB_URI: DEMO_URI })).toMatchObject({
      ok: true,
      dbName: "homie",
    });
    expect(
      resolveDemoTarget({
        HOMIE_DEMO_DB_NAME: "homie_demo_preview",
        MONGODB_URI: "mongodb+srv://preview:p@x/",
      }),
    ).toMatchObject({ ok: true, dbName: "homie_demo_preview" });
  });
});

describe("connection safety", () => {
  it("requires TLS except on this machine", () => {
    expect(connectionOptions(DEMO_URI, "homie")).toMatchObject({ tls: true });
    expect(connectionOptions("mongodb://db.example.com/x", "homie")).toMatchObject({ tls: true });
    expect(connectionOptions("mongodb://localhost:27017/x", "homie")).not.toHaveProperty("tls");
  });

  it("never repeats the connection string or the password in an error", () => {
    const error = new Error(`bad auth for ${DEMO_URI}`);
    const text = describeMongoError(error);
    expect(text).not.toContain("test-only");
    expect(text).toContain("Check the user name and password");
    const selection = Object.assign(new Error("timed out"), {
      name: "MongooseServerSelectionError",
    });
    expect(describeMongoError(selection)).toContain("Atlas IP access list");
  });
});

describe("falling back to memory", () => {
  it("starts on memory, with a reason, when the demo has no connection string", async () => {
    const startup = resolveStartupConfig({}, true);
    expect(startup.config.dataSource).toBe("memory");
    expect(startup.fallbackReason).toContain("HOMIE_DEMO_MONGODB_URI");
    const warn = vi.spyOn(logger, "warn");
    const data = await createDataLayer(startup, logger);
    expect(data.dataSource).toBe("memory");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("MONGODB IS NOT IN USE"));
    warn.mockRestore();
  });

  it("does the same for DATA_SOURCE=mongo without MONGODB_URI", () => {
    const startup = resolveStartupConfig({ DATA_SOURCE: "mongo" }, false);
    expect(startup.config.dataSource).toBe("memory");
    expect(startup.fallbackReason).toContain("MONGODB_URI");
  });

  it("keeps serving rooms when MongoDB cannot be reached", async () => {
    const startup = resolveStartupConfig({ HOMIE_DEMO_MONGODB_URI: DEMO_URI }, true);
    expect(startup.config).toMatchObject({ dataSource: "mongo", mongoDbName: "homie" });
    const failing: MongoOpener = async () => {
      throw new Error("MongoDB connection failed for homie.");
    };
    const data = await createDataLayer(startup, logger, failing);
    expect(data.dataSource).toBe("memory");
    const { apiRouter } = createContainer({
      config: startup.config,
      logger,
      repositories: data.repositories,
    });
    const app = createApp({ logger, corsOrigins: [], apiRouter, dataSource: data.dataSource });
    expect((await request(app).get("/health")).body).toEqual({
      status: "ok",
      dataSource: "memory",
    });
    const search = await request(app).post("/api/v1/searches").send({ budget: 4_000_000 });
    expect(search.status).toBe(201);
    expect(search.body.results.length).toBeGreaterThan(0);
  });

  it("still stops on a seed-target mistake", async () => {
    const startup = resolveStartupConfig(
      { DATA_SOURCE: "mongo", MONGODB_URI: "mongodb://localhost", MONGODB_DB_NAME: "homie_test" },
      false,
    );
    const wrongTarget: MongoOpener = async () => {
      throw new SeedTargetError("homie_test contains a room outside the fixtures");
    };
    await expect(createDataLayer(startup, logger, wrongTarget)).rejects.toThrow("outside");
  });
});

describe("clearing the demo commute cache", () => {
  const fake = (dbName: string) => {
    const countDocuments = vi.fn().mockResolvedValue(3);
    const deleteMany = vi.fn().mockResolvedValue({ deletedCount: 3 });
    const model = { db: { name: dbName }, countDocuments, deleteMany };
    return { model: model as unknown as Models["commuteCache"], deleteMany };
  };

  it("counts in a dry run and deletes only when asked", async () => {
    const { model, deleteMany } = fake("homie_demo_preview");
    expect(await clearDemoCommuteCache(model, true)).toBe(3);
    expect(deleteMany).not.toHaveBeenCalled();
    expect(await clearDemoCommuteCache(model, false)).toBe(3);
    expect(deleteMany).toHaveBeenCalledWith({});
  });

  it.each(["homie_test", "production"])("refuses %s", async (dbName) => {
    const { model, deleteMany } = fake(dbName);
    await expect(clearDemoCommuteCache(model, false)).rejects.toThrow("--target=");
    expect(deleteMany).not.toHaveBeenCalled();
  });
});
