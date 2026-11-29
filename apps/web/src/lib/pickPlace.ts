import type { Place } from "@/types/room";

const key = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().trim();

/**
 * The place a typed name stands for: the one with the same name (ignoring case and diacritics),
 * or the only suggestion. With several candidates the user has to choose.
 */
export function pickPlace(query: string, suggestions: readonly Place[]): Place | null {
  const wanted = key(query);
  const exact = suggestions.find((place) => key(place.n) === wanted);
  if (exact) return exact;
  return suggestions.length === 1 ? (suggestions[0] ?? null) : null;
}
