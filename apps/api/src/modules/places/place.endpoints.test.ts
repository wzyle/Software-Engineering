import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { ExternalServiceError } from "../../common/http.js";
import { createLogger } from "../../common/logger.js";
import type { GeocodingClient } from "../../infrastructure/clients/geocoding.client.js";
import { StaticGeocodingClient } from "../../infrastructure/clients/geocoding.client.js";
import { CATALOG_METRO_STATIONS, CATALOG_PLACES } from "../../data/geo/catalog.js";
import { createTestApp } from "../../test-utils/test-app.js";
import { findPlaceMentions } from "../nlp/place-mentions.js";
import { stationDisplayName } from "./place-index.js";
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
      "Đại học Sài Gòn",
    ]);
  });

  it.each([
    ["UIT", "Đại học Công nghệ Thông tin"],
    ["ĐH CNTT", "Đại học Công nghệ Thông tin"],
    ["Tao Đàn", "Công viên Tao Đàn"],
    ["tao dan", "Công viên Tao Đàn"],
    ["ga Phước Long", "Ga Phước Long"],
    ["phuoc long", "Ga Phước Long"],
    ["Đại học Bách Khoa", "ĐH Bách Khoa"],
    ["HCMUT", "ĐH Bách Khoa"],
    ["bitexco", "Tòa nhà Bitexco (Q.1)"],
    ["ga ben thanh", "Ga Bến Thành"],
    ["Suối Tiên", "Ga Bến xe Suối Tiên"],
    ["Quách Thị Trang", "Chợ Bến Thành"],
  ])("finds %j in the catalogue", async (q, expected) => {
    const { app } = await createTestApp();
    const response = await request(app).get("/api/v1/places/suggest").query({ q });
    expect(response.status).toBe(200);
    expect(response.body.map((p: { name: string }) => p.name)).toContain(expected);
    for (const place of response.body) {
      expect(Object.keys(place).sort()).toEqual(["address", "lat", "lng", "name"]);
    }
  });

  it("covers all 14 Metro stations, shown as 'Ga <name>' and found without 'ga'", async () => {
    expect(CATALOG_METRO_STATIONS).toHaveLength(14);
    expect(CATALOG_PLACES).toHaveLength(31);
    const client = new StaticGeocodingClient();
    for (const station of CATALOG_METRO_STATIONS) {
      for (const query of [`ga ${station.name}`, station.name]) {
        const places = await client.search(query, 8);
        expect(places.map((p) => p.name)).toContain(stationDisplayName(station.name));
      }
    }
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

describe("matching by words", () => {
  const names = async (q: string) =>
    (await new StaticGeocodingClient().search(q, 8)).map((place) => place.name);

  it.each([
    ["khoa bach", "ĐH Bách Khoa"],
    ["cong vien dinh", "Công viên Gia Định"],
    ["cho ben th", "Chợ Bến Thành"],
    ["san bay son nhat", "Sân bay Tân Sơn Nhất – nhà ga T1"],
    ["BK", "ĐH Bách Khoa"],
    ["UIT", "Đại học Công nghệ Thông tin"],
    ["Bến Thành", "Chợ Bến Thành"],
  ])("finds %j", async (q, expected) => {
    expect(await names(q)).toContain(expected);
  });

  it("offers both campuses for KHTN", async () => {
    expect(await names("KHTN")).toEqual(
      expect.arrayContaining(["ĐH Khoa học Tự nhiên", "ĐH Khoa học Tự nhiên – cơ sở Thủ Đức"]),
    );
  });

  it("needs every typed word", async () => {
    expect(await names("cho thu duc")).toEqual([]);
  });

  it("does not let a short form settle a place in a search sentence", () => {
    expect(findPlaceMentions("phòng gần KHTN").places).toEqual([]);
  });
});

describe("GET /api/v1/places/suggest with OpenStreetMap", () => {
  const damSen = { name: "Công viên Đầm Sen", address: "Quận 11", lat: 10.7679, lng: 106.6385 };
  const app = async () => {
    const search = vi.fn<GeocodingClient["search"]>().mockResolvedValue([damSen]);
    return { search, ...(await createTestApp({ clients: { openGeocoding: { search } } })) };
  };
  const suggest = (server: Parameters<typeof request>[0], query: Record<string, string>) =>
    request(server).get("/api/v1/places/suggest").query(query);

  it("asks it only for a search the user submitted, not while typing", async () => {
    const { app: server, search } = await app();
    expect((await suggest(server, { q: "dam sen" })).body).toEqual([]);
    expect((await suggest(server, { q: "dam sen", external: "false" })).body).toEqual([]);
    expect(search).not.toHaveBeenCalled();
    expect((await suggest(server, { q: "dam sen", external: "true" })).body).toEqual([damSen]);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("rejects another value of external", async () => {
    const { app: server } = await app();
    expect((await suggest(server, { q: "dam sen", external: "yes" })).status).toBe(400);
  });
});

describe("PlaceService merging OpenStreetMap results", () => {
  const open = (places: unknown[]): GeocodingClient => ({
    search: vi.fn().mockResolvedValue(places),
  });
  const suggest = (client: GeocodingClient, q: string) =>
    new PlaceService(
      new StaticGeocodingClient(),
      undefined,
      createLogger("silent"),
      client,
    ).suggest(q, true);

  it("keeps the catalogue first and removes the same place under another name", async () => {
    const places = await suggest(
      open([
        { name: "Landmark 81", address: "same spot", lat: 10.7951, lng: 106.7218 },
        { name: "Tòa Landmark Plus", address: "elsewhere", lat: 10.7941, lng: 106.72 },
        { name: "Landmark 81 SkyView", address: "same spot", lat: 10.795, lng: 106.7219 },
      ]),
      "landmark 81",
    );
    expect(places.map((p) => p.name)).toEqual(["Landmark 81 (Bình Thạnh)", "Tòa Landmark Plus"]);
  });

  it("keeps one result per name", async () => {
    const places = await suggest(
      open([
        { name: "Chợ Nhỏ", address: "a", lat: 10.84, lng: 106.77 },
        { name: "chợ nhỏ", address: "b", lat: 10.75, lng: 106.65 },
      ]),
      "cho nho",
    );
    expect(places.map((p) => p.address)).toEqual(["a"]);
  });

  it("drops places outside the former city and returns at most 8", async () => {
    const inside = Array.from({ length: 10 }, (_, i) => ({
      name: `Nơi ${i}`,
      address: "",
      lat: 10.7 + i / 100,
      lng: 106.65,
    }));
    const places = await suggest(
      open([
        { name: "Chợ Dĩ An", address: "Bình Dương", lat: 10.9068, lng: 106.7694 },
        { name: "Hồ Gươm", address: "Hà Nội", lat: 21.03, lng: 105.85 },
        ...inside,
      ]),
      "noi",
    );
    expect(places).toHaveLength(8);
    expect(places.map((p) => p.name)).not.toContain("Chợ Dĩ An");
    expect(places.map((p) => p.name)).not.toContain("Hồ Gươm");
  });

  it("answers from the catalogue when OpenStreetMap fails", async () => {
    const failing: GeocodingClient = {
      search: vi.fn().mockRejectedValue(new ExternalServiceError("nominatim", "HTTP 503")),
    };
    expect((await suggest(failing, "bach khoa")).map((p) => p.name)).toEqual(["ĐH Bách Khoa"]);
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
