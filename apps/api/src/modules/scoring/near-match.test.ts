import { describe, expect, it } from "vitest";
import { findNearMatch } from "./near-match.js";

const comparableMinutes = [20, 30, 40]; // average 30, so a near match needs at most 21 minutes
const budget = 4000000;

describe("findNearMatch", () => {
  it("accepts a room up to 15% over budget that is much closer than average", () => {
    expect(findNearMatch({ price: 4500000, minutes: 3, budget, comparableMinutes })).toEqual({
      overBudget: 500000,
      closerByMinutes: 27,
    });
  });

  it("rejects rooms within budget", () => {
    expect(findNearMatch({ price: 4000000, minutes: 3, budget, comparableMinutes })).toBeNull();
  });

  it("rejects rooms more than 15% over budget", () => {
    expect(findNearMatch({ price: 4600001, minutes: 3, budget, comparableMinutes })).toBeNull();
    expect(findNearMatch({ price: 4600000, minutes: 3, budget, comparableMinutes })).not.toBeNull();
  });

  it("requires the room to be at least 30% closer than the average", () => {
    expect(
      findNearMatch({ price: 4200000, minutes: 21, budget, comparableMinutes }),
    ).not.toBeNull();
    expect(findNearMatch({ price: 4200000, minutes: 22, budget, comparableMinutes })).toBeNull();
  });

  it("returns null when no room is within budget", () => {
    expect(findNearMatch({ price: 4200000, minutes: 3, budget, comparableMinutes: [] })).toBeNull();
  });
});
