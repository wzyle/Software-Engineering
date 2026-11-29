import request from "supertest";
import { describe, expect, it } from "vitest";
import { CATALOG_METRO_STATIONS, CATALOG_PLACES } from "../../data/geo/catalog.js";
import { createExpandedDemoRooms } from "../../data/seed/expanded-demo.seed.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import { createTestApp } from "../../test-utils/test-app.js";
import { isInsideHcm } from "./destination-rules.js";

const OUTSIDE = [
  ["Biên Hòa (trung tâm)", 10.9574, 106.8426],
  ["Biên Hòa (điểm trong báo cáo)", 10.95, 106.82],
  ["Dĩ An", 10.9068, 106.7694],
  ["Thủ Dầu Một", 10.9804, 106.6519],
  ["Vũng Tàu", 10.346, 107.0843],
  ["Hà Nội", 21.0285, 105.8542],
] as const;

/** Edges of the former city that must stay inside. */
const INSIDE = [
  ["thị trấn Củ Chi", 10.9736, 106.4933],
  ["Củ Chi phía bắc", 11.12, 106.46],
  ["Hóc Môn", 10.886, 106.592],
  ["Thạnh Xuân, Quận 12", 10.88, 106.675],
  ["Linh Xuân, Thủ Đức", 10.875, 106.77],
  ["Long Thạnh Mỹ, Thủ Đức", 10.843, 106.82],
  ["Nhà Bè", 10.695, 106.74],
  ["Bình Chánh", 10.687, 106.594],
  ["Cần Giờ", 10.4114, 106.9547],
] as const;

describe("inside Ho Chi Minh City (former boundary)", () => {
  it.each(OUTSIDE)("excludes %s", (_name, lat, lng) => {
    expect(isInsideHcm({ lat, lng })).toBe(false);
  });

  it.each(INSIDE)("keeps %s", (_name, lat, lng) => {
    expect(isInsideHcm({ lat, lng })).toBe(true);
  });

  it("keeps every catalogue place, Metro station and demo room", () => {
    const points = [
      ...CATALOG_PLACES,
      ...CATALOG_METRO_STATIONS,
      ...[...createSeedRooms(), ...createExpandedDemoRooms()].map((room) => ({
        name: room.title,
        ...room.location,
      })),
    ];
    expect(points.filter((p) => !isInsideHcm(p)).map((p) => p.name)).toEqual([]);
  });

  it.each(OUTSIDE)("answers 422 for a destination at %s", async (name, lat, lng) => {
    const { app } = await createTestApp();
    const response = await request(app)
      .post("/api/v1/searches")
      .send({ budget: 4_000_000, destinations: [{ name, address: "", lat, lng }] });
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("UNPROCESSABLE_ENTITY");
  });
});
