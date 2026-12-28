import { loadConfig } from "../../config/env.js";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { OverpassClient } from "../../infrastructure/clients/overpass.client.js";
import { createTestApp } from "../../test-utils/test-app.js";
import { createFixtureRooms, fixtureId } from "../../test-utils/fixtures.js";

const url = (id: number) => "/api/v1/rooms/" + fixtureId(id) + "/nearby";

it("caches by location until exactly one hour and refreshes expired results", async () => {
  let time = 0;
  const place = { category: "gym", name: "Gym", id: "node/1", distanceMeters: 42 };
  const find = vi.fn().mockResolvedValueOnce([place]).mockResolvedValue([]);
  const { app } = await createTestApp({
    rooms: createFixtureRooms(),
    clients: { nearby: { find } },
    now: () => new Date(time),
  });
  const api = request(app);
  await api.get(url(1)).expect(200, { radiusMeters: 1000, items: [place] });
  await api.get(url(2)).expect(200, { radiusMeters: 1000, items: [] });
  time = 3_599_999;
  await api.get(url(1)).expect(200, { radiusMeters: 1000, items: [place] });
  expect(find).toHaveBeenCalledTimes(2);
  time++;
  await api.get(url(1)).expect(200, { radiusMeters: 1000, items: [] });
  expect(find).toHaveBeenCalledTimes(3);
  expect(find.mock.calls[2]).toEqual(find.mock.calls[0]);
});

it("limits each category independently and keeps the closest three", async () => {
  const items = [10, 20, 30, 40].flatMap((distanceMeters) =>
    ["gym", "supermarket", "food"].map((category, index) => ({
      category,
      name: category + distanceMeters,
      distanceMeters,
      id: "node/" + (distanceMeters + index),
    })),
  );
  const { app } = await createTestApp({
    rooms: createFixtureRooms(),
    clients: { nearby: { find: vi.fn().mockResolvedValue(items) } },
  });
  await request(app)
    .get(url(1))
    .expect(200, { radiusMeters: 1000, items: items.slice(0, 9) });
});

it("reports a disabled Overpass client as unavailable instead of returning zero places", async () => {
  const { app } = await createTestApp({ rooms: createFixtureRooms() });
  const response = await request(app).get(url(1)).expect(503);
  expect(response.body.error.code).toBe("NEARBY_UNAVAILABLE");
});

it("reads OSM nodes and centers and sorts the three categories by distance", async () => {
  const fetchFn = vi.fn(async () =>
    Response.json({
      elements: [
        {
          type: "way",
          id: 1,
          center: { lat: 10.002, lon: 106 },
          tags: { shop: "supermarket", name: "Market" },
        },
        { type: "node", id: 2, lat: 10, lon: 106, tags: { amenity: "cafe", name: "Coffee" } },
        {
          type: "relation",
          id: 3,
          center: { lat: 10.001, lon: 106 },
          tags: { leisure: "fitness_centre", name: "Gym" },
        },
        {
          type: "node",
          id: 4,
          lat: 10.008,
          lon: 106.008,
          tags: { amenity: "cafe", name: "Outside circle, inside box" },
        },
      ],
    }),
  );
  const items = await new OverpassClient("https://example.test", fetchFn).find({
    lat: 10,
    lng: 106,
  });
  expect(items.map((p) => p.category)).toEqual(["food", "gym", "supermarket"]);
  expect(items[1].distanceMeters).toBe(111);
});

it("keeps room details available, retries errors and caches even empty results", async () => {
  const find = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue([]);
  const { app } = await createTestApp({
    rooms: createFixtureRooms(),
    clients: { nearby: { find } },
  });
  await request(app).get(url(7)).expect(410);
  await request(app).get(url(8)).expect(404);
  const error = await request(app).get(url(1)).expect(503);
  expect(error.body.error.code).toBe("NEARBY_UNAVAILABLE");
  await request(app)
    .get("/api/v1/rooms/" + fixtureId(1))
    .expect(200);
  for (let i = 0; i < 2; i++)
    await request(app).get(url(1)).expect(200, { radiusMeters: 1000, items: [] });
  expect(find).toHaveBeenCalledTimes(2);
});

it("asks OSM for bus stops and keeps only those within 300 m, named or not", async () => {
  const stop = (id: number, lat: number) => ({
    type: "node",
    id,
    lat,
    lon: 106,
    tags: { highway: "bus_stop" },
  });
  const fetchFn = vi.fn<typeof fetch>(async () =>
    Response.json({ elements: [stop(1, 10.0026), stop(2, 10.0028)] }),
  );
  const items = await new OverpassClient("https://example.test", fetchFn).find({
    lat: 10,
    lng: 106,
  });
  expect(String(fetchFn.mock.calls[0][1]?.body)).toContain("bus_stop");
  expect(items).toEqual([
    { id: "node/1", category: "bus_stop", name: "Trạm xe buýt", distanceMeters: 289 },
  ]);
});

it("does not present a partial Overpass timeout as an empty neighborhood", async () => {
  const client = new OverpassClient("https://example.test", async () =>
    Response.json({ remark: "timeout", elements: [] }),
  );
  await expect(client.find({ lat: 10, lng: 106 })).rejects.toThrow();
});

it("uses a public backup only for the default endpoint unless configured explicitly", () => {
  expect(loadConfig({}).overpassFallbackUrl).toBe(
    "https://maps.vk.com/osm/tools/overpass/api/interpreter",
  );
  expect(loadConfig({ OVERPASS_FALLBACK_URL: "off" }).overpassFallbackUrl).toBeUndefined();
  expect(loadConfig({ OVERPASS_URL: "https://private.test" }).overpassFallbackUrl).toBeUndefined();
  expect(loadConfig({ OVERPASS_URL: "off" }).overpassUrl).toBeUndefined();
});

it.each([503, 200])(
  "retries a failed or incomplete response (%i) once, preserving the request",
  async (status) => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ remark: "timeout", elements: [] }, { status }))
      .mockResolvedValueOnce(
        Response.json({
          elements: [
            { type: "node", id: 5, lat: 10, lon: 106, tags: { amenity: "cafe", name: "Cafe" } },
            {
              type: "node",
              id: 6,
              lat: 10.008,
              lon: 106.008,
              tags: { amenity: "cafe", name: "Outside" },
            },
          ],
        }),
      );
    const client = new OverpassClient("https://primary.test", fetchFn, "https://backup.test");
    const places = await client.find({ lat: 10, lng: 106 });
    expect(places.map((p) => p.name)).toEqual(["Cafe"]);
    expect(fetchFn.mock.calls.map(([url]) => url)).toEqual([
      "https://primary.test",
      "https://backup.test",
    ]);
    expect(String(fetchFn.mock.calls[1][1]?.body)).toBe(String(fetchFn.mock.calls[0][1]?.body));
  },
);

it("does not retry valid empty data or turn a double outage into an empty result", async () => {
  const fetchFn = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ elements: [] }))
    .mockRejectedValue(new Error("offline"));
  const create = () => new OverpassClient("https://primary.test", fetchFn, "https://backup.test");
  const point = { lat: 10, lng: 106 };
  await expect(create().find(point)).resolves.toEqual([]);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await expect(create().find(point)).rejects.toThrow();
  expect(fetchFn).toHaveBeenCalledTimes(3);
});
