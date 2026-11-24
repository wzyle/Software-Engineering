import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { ExternalServiceError } from "../../common/http.js";
import { createLogger } from "../../common/logger.js";
import type { GeocodingClient } from "../../infrastructure/clients/geocoding.client.js";
import { StaticGeocodingClient } from "../../infrastructure/clients/geocoding.client.js";
import { createTestApp } from "../../test-utils/test-app.js";
import { PlaceService } from "./place.service.js";

describe("GET /api/v1/places/suggest", () => {
  it("suggests places from the built-in list in the contract shape", async () => {
    const { app } = await createTestApp();
    const response = await request(app).get("/api/v1/places/suggest").query({ q: "bach khoa" });
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        name: "ĐH Bách Khoa",
        address: "268 Lý Thường Kiệt, Quận 10",
        lat: 10.7721,
        lng: 106.6604,
      },
    ]);
  });

  it("matches by address and ignores case", async () => {
    const { app } = await createTestApp();
    const response = await request(app).get("/api/v1/places/suggest").query({ q: "QUẬN 5" });
    expect(response.body.map((p: { name: string }) => p.name)).toEqual([
      "ĐH Khoa học Tự nhiên",
      "ĐH Sư phạm TP.HCM",
    ]);
  });

  it("returns an empty list when nothing matches", async () => {
    const { app } = await createTestApp();
    const response = await request(app).get("/api/v1/places/suggest").query({ q: "zzzz" });
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("requires a non-empty q", async () => {
    const { app } = await createTestApp();
    for (const query of [{}, { q: "" }, { q: "   " }]) {
      const response = await request(app).get("/api/v1/places/suggest").query(query);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });
});

describe("PlaceService with a remote geocoder", () => {
  const logger = createLogger("silent");
  const staticClient = new StaticGeocodingClient();

  it("adds remote places inside HCM, drops others, and removes duplicates", async () => {
    const remote: GeocodingClient = {
      search: vi.fn().mockResolvedValue([
        { name: "ĐH Bách Khoa", address: "dup", lat: 10.77, lng: 106.66 },
        { name: "Chợ Bến Thành", address: "Lê Lợi", lat: 10.7725, lng: 106.698 },
        { name: "Hồ Gươm", address: "Hà Nội", lat: 21.03, lng: 105.85 },
      ]),
    };
    const places = await new PlaceService(staticClient, remote, logger).suggest("bach");
    expect(places.map((p) => p.name)).toEqual(["ĐH Bách Khoa", "Chợ Bến Thành"]);
    expect(places[0]?.address).toBe("268 Lý Thường Kiệt, Quận 10");
  });

  it("still answers from the built-in list when the remote geocoder fails", async () => {
    const remote: GeocodingClient = {
      search: vi.fn().mockRejectedValue(new ExternalServiceError("geocoding", "timed out")),
    };
    const places = await new PlaceService(staticClient, remote, logger).suggest("bach khoa");
    expect(places.map((p) => p.name)).toEqual(["ĐH Bách Khoa"]);
  });
});
