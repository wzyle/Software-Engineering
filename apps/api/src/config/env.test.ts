import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "./env.js";

describe("loadConfig", () => {
  it("applies defaults so the API runs with an empty environment", () => {
    const config = loadConfig({});
    expect(config).toMatchObject({
      port: 3000,
      host: "127.0.0.1",
      dataSource: "memory",
      geminiApiKey: undefined,
      mapboxToken: undefined,
      nominatimUrl: "https://nominatim.openstreetmap.org",
      routingUrl: undefined,
      routingFootUrl: undefined,
      routingMinIntervalMs: 1000,
    });
    expect(config.corsOrigins).toEqual(["http://localhost:5173", "http://127.0.0.1:5173"]);
  });

  it("treats empty values from a .env file as not set", () => {
    const config = loadConfig({ GEMINI_API_KEY: "", MAPBOX_TOKEN: "  ", ROUTING_URL: "" });
    expect(config.geminiApiKey).toBeUndefined();
    expect(config.mapboxToken).toBeUndefined();
    expect(config.routingUrl).toBeUndefined();
  });

  it("parses numbers and comma-separated origins", () => {
    const config = loadConfig({ PORT: "8080", CORS_ORIGIN: "https://a.test, https://b.test" });
    expect(config.port).toBe(8080);
    expect(config.corsOrigins).toEqual(["https://a.test", "https://b.test"]);
  });

  it("requires MONGODB_URI when DATA_SOURCE=mongo", () => {
    expect(() => loadConfig({ DATA_SOURCE: "mongo" })).toThrow(ConfigError);
    expect(() => loadConfig({ DATA_SOURCE: "mongo" })).toThrow(/MONGODB_URI/);
    expect(
      loadConfig({ DATA_SOURCE: "mongo", MONGODB_URI: "mongodb://localhost/homie" }).mongoUri,
    ).toBe("mongodb://localhost/homie");
  });

  it("reads the MongoDB database name next to the URI", () => {
    expect(loadConfig({}).mongoDbName).toBe("homie");
    const config = loadConfig({
      DATA_SOURCE: "mongo",
      MONGODB_URI: "mongodb://localhost",
      MONGODB_DB_NAME: "homie_test",
    });
    expect(config.mongoDbName).toBe("homie_test");
  });

  it("fails fast with a readable message for invalid values", () => {
    expect(() => loadConfig({ PORT: "abc" })).toThrow(/PORT/);
    expect(() => loadConfig({ DATA_SOURCE: "sqlite" })).toThrow(/DATA_SOURCE/);
  });
});
