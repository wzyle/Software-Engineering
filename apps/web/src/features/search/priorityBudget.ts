import type { Preferences } from "@/types/preferences";
import type { SearchFilters } from "@/types/search";
import type { SearchResponse } from "@/services/searchApi";
import { upperPrice, withMaxPrice } from "./searchRequest";

/*
 * The "Ngân sách tối đa" box follows the upper price of each search, until the user types in it.
 * A typed value stays until the user searches for a new sentence.
 */

export function editBudget(prefs: Preferences, budget: number | null): Preferences {
  return { ...prefs, budget, budgetEdited: true };
}

/** The user searched for a sentence: the box follows the results again. */
export function startSentenceSearch(prefs: Preferences): Preferences {
  return { ...prefs, budgetEdited: false };
}

/** Applied to the box when the result of a search arrives. No upper price empties it. */
export function followSearch(prefs: Preferences, parsed: SearchResponse["parsed"]): Preferences {
  if (prefs.budgetEdited) return prefs;
  const budget = upperPrice(parsed);
  return budget === prefs.budget ? prefs : { ...prefs, budget };
}

/** Phân tích sends the value in the box, so the price chip has to show the same one. */
export function filtersForAnalysis(
  filters: SearchFilters | null,
  budget: number | null,
): SearchFilters | null {
  return filters && budget ? withMaxPrice(filters, budget / 1_000_000) : filters;
}
