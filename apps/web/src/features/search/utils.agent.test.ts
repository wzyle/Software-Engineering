import { describe, expect, it } from "vitest";
import type { SearchFilters } from "@/types/search";
import { countFilters } from "./utils";

// countFilters is pure: no network, database or clock is involved, so nothing needs mocking.
const empty = (): SearchFilters => ({
  minPrice: null,
  price: null,
  districts: [],
  area: null,
  amenities: [],
  roomType: null,
});

const withOverrides = (overrides: Partial<SearchFilters>): SearchFilters => ({
  ...empty(),
  ...overrides,
});

describe("countFilters - normal", () => {
  it("returns 0 when no filter is set", () => {
    expect(countFilters(empty())).toBe(0);
  });

  it("counts a max price as one filter", () => {
    expect(countFilters(withOverrides({ price: 5 }))).toBe(1);
  });

  it("counts a min price as one filter", () => {
    expect(countFilters(withOverrides({ minPrice: 2 }))).toBe(1);
  });

  it("counts a room type as one filter", () => {
    expect(countFilters(withOverrides({ roomType: "studio" }))).toBe(1);
  });

  it("counts a minimum area as one filter", () => {
    expect(countFilters(withOverrides({ area: 20 }))).toBe(1);
  });

  it("counts each selected district as one filter", () => {
    expect(countFilters(withOverrides({ districts: ["Q1", "Q3", "Binh Thanh"] }))).toBe(3);
  });

  it("counts each selected amenity as one filter", () => {
    expect(countFilters(withOverrides({ amenities: ["wifi", "parking"] }))).toBe(2);
  });

  it("adds up every kind of filter together", () => {
    const filters: SearchFilters = {
      minPrice: 2,
      price: 6,
      districts: ["Q1", "Q3"],
      area: 25,
      amenities: ["wifi", "ac", "parking"],
      roomType: "apartment",
    };
    expect(countFilters(filters)).toBe(9);
  });
});

describe("countFilters - boundary", () => {
  it("counts a single district as exactly 1 (smallest non-empty list)", () => {
    expect(countFilters(withOverrides({ districts: ["Q1"] }))).toBe(1);
  });

  it("counts empty district and amenity lists as 0", () => {
    expect(countFilters(withOverrides({ districts: [], amenities: [] }))).toBe(0);
  });

  it("does not count a null price, min price or area", () => {
    expect(countFilters(withOverrides({ price: null, minPrice: null, area: null }))).toBe(0);
  });

  it("does not count a zero price, min price or area as an active filter", () => {
    expect(countFilters(withOverrides({ price: 0, minPrice: 0, area: 0 }))).toBe(0);
  });

  it("counts the smallest positive price (just above zero)", () => {
    expect(countFilters(withOverrides({ price: 0.1 }))).toBe(1);
  });

  it("does not count an empty room type string", () => {
    expect(countFilters(withOverrides({ roomType: "" }))).toBe(0);
  });

  it("counts a one-character room type", () => {
    expect(countFilters(withOverrides({ roomType: "a" }))).toBe(1);
  });

  it("scales linearly with list length (n and n+1 items)", () => {
    const three = ["a", "b", "c"];
    expect(countFilters(withOverrides({ amenities: three }))).toBe(3);
    expect(countFilters(withOverrides({ amenities: [...three, "d"] }))).toBe(4);
  });
});

describe("countFilters - errors", () => {
  it("throws when the filters object is null", () => {
    expect(() => countFilters(null as unknown as SearchFilters)).toThrow();
  });

  it("throws when the filters object is undefined", () => {
    expect(() => countFilters(undefined as unknown as SearchFilters)).toThrow();
  });

  it("throws when the districts list is missing", () => {
    const broken = { ...empty(), districts: undefined } as unknown as SearchFilters;
    expect(() => countFilters(broken)).toThrow();
  });

  it("throws when the amenities list is missing", () => {
    const broken = { ...empty(), amenities: undefined } as unknown as SearchFilters;
    expect(() => countFilters(broken)).toThrow();
  });

  it("does not change the filters it is given", () => {
    const filters = withOverrides({ districts: ["Q1"], amenities: ["wifi"], price: 3 });
    const snapshot = JSON.stringify(filters);
    countFilters(filters);
    expect(JSON.stringify(filters)).toBe(snapshot);
  });
});
