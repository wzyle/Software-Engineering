import { describe, expect, it } from "vitest";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import type { Room } from "../../domain/room.js";
import { docToRoom, roomToDoc } from "../../infrastructure/repositories/mongo/mappers.js";
import { toRoomDetails, toRoomSummary } from "./room.mapper.js";

function room(overrides: Partial<Room> = {}): Room {
  const [first] = createSeedRooms();
  if (!first) throw new Error("seed missing");
  return { ...first, ...overrides };
}

describe("room mapper", () => {
  it("never returns the internal trustScore, noise or traffic scores", () => {
    const withTrust = room({ trustScore: 99 });
    expect(withTrust.trustScore).toBe(99); // kept in the domain
    for (const dto of [toRoomSummary(withTrust), toRoomDetails(withTrust)]) {
      expect(dto).not.toHaveProperty("trustScore");
      expect(dto).not.toHaveProperty("noiseScore");
      expect(dto).not.toHaveProperty("trafficScore");
      expect(JSON.stringify(dto)).not.toContain("trustScore");
    }
  });

  it("returns image URLs sorted by their order", () => {
    const dto = toRoomSummary(
      room({
        images: [
          { url: "https://img.test/c.jpg", order: 3 },
          { url: "https://img.test/a.jpg", order: 1, publicId: "homie/a" },
          { url: "https://img.test/b.jpg", order: 2 },
        ],
      }),
    );
    expect(dto.images).toEqual([
      "https://img.test/a.jpg",
      "https://img.test/b.jpg",
      "https://img.test/c.jpg",
    ]);
  });

  it("keeps 0 (free) and null (unknown) fees apart", () => {
    const dto = toRoomDetails(
      room({ fees: { electricity: 3800, water: null, internet: 0, parking: null } }),
    );
    expect(dto.fees).toEqual({ electricity: 3800, water: null, internet: 0, parking: null });
  });

  it("returns lat and lng and ISO 8601 dates", () => {
    const dto = toRoomDetails(room({ updatedAt: new Date("2026-11-12T09:30:00Z") }));
    expect(dto).toMatchObject({
      lat: 10.7742,
      lng: 106.6665,
      updatedAt: "2026-11-12T09:30:00.000Z",
    });
  });
});

describe("room document round trip", () => {
  it("stores ids as ObjectIds, fees with null and images with publicId", () => {
    const original = room({
      fees: { electricity: null, water: 100000, internet: 0, parking: null },
      images: [{ url: "https://img.test/a.jpg", order: 1, publicId: "homie/a" }],
    });
    const doc = roomToDoc(original);
    expect(doc._id.toHexString()).toBe(original.id);
    expect(doc.fees.electricity).toBeNull();
    expect(doc.images).toEqual([{ url: "https://img.test/a.jpg", order: 1, publicId: "homie/a" }]);
    expect(docToRoom(doc)).toEqual(original);
  });
});
