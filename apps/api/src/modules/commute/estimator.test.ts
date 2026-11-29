import { describe, expect, it } from "vitest";
import { PLACES } from "../../data/seed/places.seed.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import { estimateCommute } from "./estimator.js";
import { haversineKm } from "./geo.js";
import { weightedMotorbikeMinutes } from "./weighted-minutes.js";
import { rid } from "../../test-utils/ids.js";

const rooms = createSeedRooms();

function commuteOf(roomId: string, placeName: string) {
  const room = rooms.find((r) => r.id === roomId);
  const place = PLACES.find((p) => p.name === placeName);
  if (!room || !place) throw new Error("fixture missing");
  return estimateCommute(
    { id: room.id, ...room.location },
    { name: place.name, lat: place.lat, lng: place.lng },
  );
}

describe("estimateCommute (golden values from geo-data.js)", () => {
  it("computes motorbike, walking and bus times from the road distance", () => {
    const c = commuteOf(rid(5), "Làng Đại học Thủ Đức");
    expect(c).toMatchObject({
      destinationName: "Làng Đại học Thủ Đức",
      distanceKm: 4.7,
      motorbike: { minutes: 16, km: 6.4, source: "estimate" },
      walking: { minutes: 79, source: "estimate" },
      bus: { minutes: 33, route: "104", source: "estimate" },
    });
  });

  it("applies the 1.35 road factor and a 3 minute floor for the motorbike", () => {
    const c = commuteOf(rid(1), "ĐH Bách Khoa");
    const straight = haversineKm({ lat: 10.7742, lng: 106.6665 }, { lat: 10.7721, lng: 106.6604 });
    expect(c.motorbike.km).toBe(Math.round(straight * 1.35 * 10) / 10);
    expect(c.motorbike.minutes).toBe(3);
    // walking uses the same road distance and has no minimum
    expect(c.walking.minutes).toBe(Math.round(((straight * 1.35) / 4.8) * 60));
  });

  it("offers metro when stations are within 1.3 km of both ends", () => {
    const c = commuteOf(rid(4), "ĐH Kinh tế TP.HCM");
    expect(c.metro).toEqual({
      available: true,
      minutes: 44,
      station: "Công viên Văn Thánh",
      source: "estimate",
    });
  });

  it("offers metro for a central room too", () => {
    const c = commuteOf(rid(11), "Tòa nhà Bitexco (Q.1)");
    expect(c.metro).toMatchObject({ available: true, minutes: 28, station: "Bến Thành" });
  });

  it("marks metro unavailable when no station is within 1.3 km", () => {
    const c = commuteOf(rid(1), "ĐH Bách Khoa");
    expect(c.metro).toEqual({ available: false, minutes: null, station: null, source: "estimate" });
  });

  it("marks metro unavailable when both ends use the same station", () => {
    const room = { id: "x", lat: 10.7727, lng: 106.6982 };
    const target = { name: "Gần ga Bến Thành", lat: 10.7725, lng: 106.698 };
    expect(estimateCommute(room, target).metro.available).toBe(false);
  });

  it("varies the bus route for non-numeric ids without failing", () => {
    const c = estimateCommute(
      { id: "65f1c0ffee", lat: 10.77, lng: 106.67 },
      { name: "T", lat: 10.78, lng: 106.69 },
    );
    expect(c.bus.route).toMatch(/^(52|104|18|93|150|08)$/);
  });
});

describe("weightedMotorbikeMinutes", () => {
  const commutes = [commuteOf(rid(1), "ĐH Bách Khoa"), commuteOf(rid(5), "Làng Đại học Thủ Đức")];

  it("weights minutes by destination priority", () => {
    const minutes = weightedMotorbikeMinutes(commutes, [{ priority: 3 }, { priority: 1 }]);
    expect(minutes).toBeCloseTo((3 * 3 + 1 * 16) / 4);
  });

  it("is a plain average when priorities are equal", () => {
    expect(weightedMotorbikeMinutes(commutes, [{ priority: 2 }, { priority: 2 }])).toBeCloseTo(9.5);
  });

  it("returns null without destinations", () => {
    expect(weightedMotorbikeMinutes([], [])).toBeNull();
  });
});
