import { describe, expect, it } from "vitest";
import { DEFAULT_PREFERENCES } from "@/lib/scoring";
import type { SearchResponse } from "@/services/searchApi";
import type { Preferences } from "@/types/preferences";
import {
  editBudget,
  filtersForAnalysis,
  followSearch,
  startSentenceSearch,
} from "./priorityBudget";
import { buildSearchBody, filtersFromParsed } from "./searchRequest";

const parsedWithMax = (max: number | null, min: number | null = null) =>
  ({
    budget: max,
    priceRange:
      min === null && max === null ? null : { min, max, minInclusive: true, maxInclusive: true },
    district: [],
    amenities: [],
    roomType: null,
    minArea: null,
    destinations: [],
  }) satisfies SearchResponse["parsed"];

/** The body Phân tích sends for the box and the chips on screen. */
function analyzeBody(prefs: Preferences, filters: ReturnType<typeof filtersFromParsed> | null) {
  return buildSearchBody({
    text: "câu đang hiển thị",
    filters: filtersForAnalysis(filters, prefs.budget),
    priorityBudget: prefs.budget,
    analyze: true,
    destinations: [],
  });
}

describe("the budget box the user did not touch", () => {
  it("takes the upper price of every new sentence", () => {
    let prefs = followSearch(startSentenceSearch(DEFAULT_PREFERENCES), parsedWithMax(5_000_000));
    expect(prefs.budget).toBe(5_000_000);

    prefs = followSearch(startSentenceSearch(prefs), parsedWithMax(3_000_000));
    expect(prefs.budget).toBe(3_000_000);
    expect(analyzeBody(prefs, null).budget).toBe(3_000_000);
  });

  it("is emptied by a sentence without an upper price", () => {
    const filled = followSearch(DEFAULT_PREFERENCES, parsedWithMax(5_000_000));
    const next = followSearch(startSentenceSearch(filled), parsedWithMax(null, 3_000_000));
    expect(next.budget).toBeNull();
  });
});

describe("the budget box the user typed in", () => {
  const typed = editBudget(followSearch(DEFAULT_PREFERENCES, parsedWithMax(5_000_000)), 4_200_000);

  it("keeps the typed value when other results arrive, and Phân tích sends it", () => {
    const prefs = followSearch(typed, parsedWithMax(3_000_000));
    expect(prefs.budget).toBe(4_200_000);
    expect(analyzeBody(prefs, null)).toMatchObject({ analyze: true, budget: 4_200_000 });
  });

  it("makes the price chip agree with the value Phân tích sends", () => {
    const chips = filtersFromParsed(parsedWithMax(5_000_000, 3_000_000));
    expect(filtersForAnalysis(chips, typed.budget)).toMatchObject({ price: 4.2, minPrice: 3 });
    expect(analyzeBody(typed, chips)).toMatchObject({
      budget: 4_200_000,
      priceRange: { min: 3_000_000 },
    });
  });

  it("keeps a box the user emptied", () => {
    expect(followSearch(editBudget(typed, null), parsedWithMax(3_000_000)).budget).toBeNull();
  });

  it("follows the results again after a new sentence is searched", () => {
    const prefs = followSearch(startSentenceSearch(typed), parsedWithMax(3_000_000));
    expect(prefs.budget).toBe(3_000_000);
  });
});
