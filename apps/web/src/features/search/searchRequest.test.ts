import { describe, expect, it } from "vitest";
import type { SearchResponse } from "@/services/searchApi";
import {
  BROWSE_BUDGET,
  buildSearchBody,
  EMPTY_FILTERS,
  filtersFromParsed,
  readFilters,
  upperPrice,
  withMaxPrice,
} from "./searchRequest";

const parsed: SearchResponse["parsed"] = {
  budget: 5_000_000,
  priceRange: { min: 3_000_000, max: 5_000_000, minInclusive: true, maxInclusive: true },
  district: ["Tân Phú"],
  amenities: ["Máy lạnh"],
  roomType: "CAN_HO",
  minArea: 25,
  destinations: [],
};

const base = { priorityBudget: null, analyze: false, destinations: undefined };

describe("an empty search box", () => {
  it("searches without a sentence: no example query is sent", () => {
    const body = buildSearchBody({ ...base, text: "   ", filters: null });
    expect(body).toEqual({ analyze: false, budget: BROWSE_BUDGET });
    expect(body).not.toHaveProperty("query");
  });
});

describe("a search without a price limit", () => {
  it("shows no price chip for the budget that keeps every room", () => {
    const browse = {
      ...parsed,
      budget: BROWSE_BUDGET,
      priceRange: { min: null, max: BROWSE_BUDGET, minInclusive: true, maxInclusive: true },
    };
    expect(upperPrice(browse)).toBeNull();
    expect(filtersFromParsed(browse).price).toBeNull();
    expect(upperPrice(parsed)).toBe(5_000_000);
  });
});

describe("a text search", () => {
  it("sends the sentence and leaves destinations to the API", () => {
    const body = buildSearchBody({ ...base, text: "phòng gần UIT", filters: null });
    expect(body).toEqual({ analyze: false, query: "phòng gần UIT" });
  });

  it("sends the priority budget only when analyzing", () => {
    const input = { ...base, text: "gần UIT", filters: null, priorityBudget: 4_000_000 };
    expect(buildSearchBody(input)).not.toHaveProperty("budget");
    expect(buildSearchBody({ ...input, analyze: true }).budget).toBe(4_000_000);
  });
});

describe("touching a filter chip after a text search", () => {
  const filters = filtersFromParsed(parsed);

  it("shows every condition read from the sentence", () => {
    expect(filters).toEqual({
      minPrice: 3,
      price: 5,
      districts: ["Tân Phú"],
      amenities: ["Máy lạnh"],
      roomType: "CAN_HO",
      area: 25,
    });
  });

  it("keeps all of them when one chip is added", () => {
    const next = { ...filters, amenities: [...filters.amenities, "WC riêng"] };
    expect(buildSearchBody({ ...base, text: "câu cũ", filters: next })).toEqual({
      analyze: false,
      budget: 5_000_000,
      priceRange: { min: 3_000_000 },
      filters: {
        districts: ["Tân Phú"],
        minArea: 25,
        amenities: ["Máy lạnh", "WC riêng"],
        roomType: "CAN_HO",
      },
    });
  });

  it("keeps a lower bound alone", () => {
    const only = { ...EMPTY_FILTERS, minPrice: 3 };
    expect(buildSearchBody({ ...base, text: "", filters: only })).toEqual({
      analyze: false,
      priceRange: { min: 3_000_000 },
    });
  });

  it("removes everything with cleared filters instead of adding any", () => {
    expect(buildSearchBody({ ...base, text: "câu cũ", filters: EMPTY_FILTERS })).toEqual({
      analyze: false,
      budget: BROWSE_BUDGET,
    });
  });

  it("drops a lower bound that a new upper price contradicts", () => {
    expect(withMaxPrice(filters, 2)).toMatchObject({ price: 2, minPrice: null });
    expect(withMaxPrice(filters, 4)).toMatchObject({ price: 4, minPrice: 3 });
  });

  it("restores the filters from the page address", () => {
    expect(readFilters(JSON.stringify(filters))).toEqual(filters);
    expect(readFilters("không phải JSON")).toBeNull();
  });
});
