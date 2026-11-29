import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KNOWN_AMENITIES } from "../../modules/nlp/query-parser.js";
import { isInsideHcm } from "../../modules/searches/destination-rules.js";
import { roomToDoc } from "../../infrastructure/repositories/mongo/mappers.js";
import { createExpandedDemoRooms, EXPANDED_DEMO_SOURCE } from "./expanded-demo.seed.js";
import { createSeedRooms } from "./rooms.seed.js";

describe("expanded demo rooms", () => {
  const rooms = createExpandedDemoRooms();

  it("generates 100 deterministic IDs distinct from the original rooms", () => {
    expect(rooms).toHaveLength(100);
    expect(createExpandedDemoRooms()).toEqual(rooms);
    expect(createExpandedDemoRooms()[0]).not.toBe(rooms[0]);
    const allIds = [...createSeedRooms(), ...rooms].map((room) => room.id);
    expect(new Set(allIds).size).toBe(114);
    expect(allIds.every((id) => /^[a-f0-9]{24}$/.test(id))).toBe(true);
  });

  it("covers the planned districts, rental types, amenities and price boundaries", () => {
    const count = (key: "district" | "roomType") =>
      Object.fromEntries(
        [...new Set(rooms.map((room) => room[key]))].map((value) => [
          value,
          rooms.filter((room) => room[key] === value).length,
        ]),
      );
    expect(count("district")).toEqual({
      "Quận 1": 12,
      "Quận 3": 12,
      "Quận 5": 12,
      "Quận 10": 16,
      "Bình Thạnh": 16,
      "Thủ Đức": 18,
      "Gò Vấp": 14,
    });
    expect(count("roomType")).toEqual({
      PHONG_TRO: 45,
      CAN_HO: 25,
      NHA_NGUYEN_CAN: 20,
      KY_TUC_XA: 10,
    });
    expect(new Set(rooms.flatMap((room) => room.amenities))).toEqual(new Set(KNOWN_AMENITIES));
    const prices = rooms.map((room) => room.price);
    expect(prices.every(Number.isSafeInteger)).toBe(true);
    expect(Math.min(...prices)).toBe(1_000_000);
    expect(Math.max(...prices)).toBe(25_000_000);
    for (const [id, price] of [
      ["65f0d1000000000000000025", 3_000_000],
      ["65f0d1000000000000000026", 5_000_000],
    ]) {
      expect(rooms.find((room) => room.id === id)).toMatchObject({ price, district: "Quận 10" });
    }
  });

  it("converts locations to GeoJSON and uses a distinct new photo for each listing", () => {
    const locations = new Set<string>();
    const photoUrls = new Set<string>();
    for (const room of rooms) {
      expect(room.status).toBe("AVAILABLE");
      expect(room.source.name).toBe(EXPANDED_DEMO_SOURCE);
      expect(room.area).toBeGreaterThan(0);
      expect(isInsideHcm(room.location)).toBe(true);
      const doc = roomToDoc(room);
      expect(doc.location).toEqual({
        type: "Point",
        coordinates: [room.location.lng, room.location.lat],
      });
      locations.add(doc.location.coordinates.join(","));
      expect(room.images).toHaveLength(1);
      for (const image of room.images) {
        expect(image.url).toMatch(/^\/demo-rooms\/expanded\/room-\d{3}\.jpg$/);
        photoUrls.add(image.url);
        expect(existsSync(new URL(`../../../../web/public${image.url}`, import.meta.url))).toBe(
          true,
        );
      }
    }
    expect(locations.size).toBe(100);
    expect(photoUrls.size).toBe(100);
  });
});
