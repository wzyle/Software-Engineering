import type { Place } from "@/types/room";

/* The recent searches and places of this browser, newest first. */

export const HISTORY_LIMIT = 10;

/** Two entries that differ only in case or spacing are the same one. */
const sameText = (text: string) => text.trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");

function addNewest<T>(list: readonly T[], item: T, keyOf: (entry: T) => string): T[] {
  const key = keyOf(item);
  return [item, ...list.filter((entry) => keyOf(entry) !== key)].slice(0, HISTORY_LIMIT);
}

/** An empty search is not remembered. */
export function addRecentSearch(list: readonly string[], text: string): readonly string[] {
  const trimmed = text.trim();
  return trimmed ? addNewest(list, trimmed, sameText) : list;
}

export function addRecentPlace(list: readonly Place[], { n, a, lat, lng }: Place): Place[] {
  return addNewest(list, { n, a, lat, lng }, (place) => sameText(place.n));
}
