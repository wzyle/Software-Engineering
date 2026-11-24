import { describe, expect, it } from "vitest";
import { isInsideHcm } from "../modules/searches/destination-rules.js";
import { estimateCommute } from "../modules/commute/estimator.js";
import {
  DEST_A,
  DEST_B,
  FIXTURE,
  UNCACHED_DESTINATION,
  createCachedPair,
  createFixtureRooms,
  fixtureId,
} from "./fixtures.js";
import { destinationKey } from "../modules/commute/geo.js";

const rooms = createFixtureRooms();
const minutesTo = (n: number) => {
  const room = rooms.find((r) => r.id === fixtureId(n));
  if (!room) throw new Error("fixture missing");
  return estimateCommute({ id: room.id, ...room.location }, DEST_A).motorbike.minutes;
};
const isAvailable = (n: number) => rooms.find((r) => r.id === fixtureId(n))?.status === "AVAILABLE";

/** These tests keep the fixtures honest: the rule tests rely on exactly these numbers. */
describe("contract fixtures", () => {
  it("a) four AVAILABLE rooms within 4,000,000 with an air conditioner, plus one that fails the filter", () => {
    const acInBudget = rooms.filter(
      (r) => r.status === "AVAILABLE" && r.price <= 4_000_000 && r.amenities.includes("Máy lạnh"),
    );
    expect(acInBudget.map((r) => r.id)).toEqual([1, 2, 3, 4].map(fixtureId));
    const failing = rooms.filter(
      (r) => r.status === "AVAILABLE" && !r.amenities.includes("Máy lạnh"),
    );
    expect(failing.map((r) => r.id)).toEqual([fixtureId(FIXTURE.NO_AC)]);
  });

  it("b) one AVAILABLE room at 4,400,000 takes 6 minutes while the fastest in-budget room takes 12", () => {
    const near = rooms.find((r) => r.id === fixtureId(FIXTURE.NEAR));
    expect(near).toMatchObject({ price: 4_400_000, status: "AVAILABLE" });
    expect(minutesTo(FIXTURE.NEAR)).toBe(6);
    const inBudget = [1, 2, 3, 4].map(minutesTo);
    expect(inBudget).toEqual([12, 14, 16, 18]);
    expect(Math.min(...inBudget)).toBe(12);
  });

  it("c) one RENTED room and one REMOVED room", () => {
    expect(rooms.find((r) => r.id === fixtureId(FIXTURE.RENTED))?.status).toBe("RENTED");
    expect(rooms.find((r) => r.id === fixtureId(FIXTURE.REMOVED))?.status).toBe("REMOVED");
    expect(isAvailable(FIXTURE.RENTED)).toBe(false);
  });

  it("d) two valid destinations, one cached route pair and one uncached pair", () => {
    expect(isInsideHcm(DEST_A)).toBe(true);
    expect(isInsideHcm(DEST_B)).toBe(true);
    expect(DEST_A.name).not.toBe(DEST_B.name);
    const cached = createCachedPair();
    expect(cached.roomId).toBe(fixtureId(FIXTURE.AC_3));
    expect(cached.destinationKey).toBe(destinationKey(DEST_A));
    expect(destinationKey(UNCACHED_DESTINATION)).not.toBe(cached.destinationKey);
  });

  it("uses fixed ObjectIds", () => {
    expect(rooms.every((r) => /^[0-9a-f]{24}$/.test(r.id))).toBe(true);
    expect(new Set(rooms.map((r) => r.id)).size).toBe(rooms.length);
  });
});
