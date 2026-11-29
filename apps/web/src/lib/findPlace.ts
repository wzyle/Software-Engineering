import type { Place } from "@/types/room";
import { pickPlace } from "./pickPlace";

export type PlaceSearch = (
  query: string,
  signal?: AbortSignal,
  external?: boolean,
) => Promise<Place[]>;

export interface FoundPlace {
  /** The place the typed name stands for, null when there is none or the user has to choose */
  place: Place | null;
  suggestions: Place[];
}

/**
 * Looks up a destination the user asked for. The catalogue answers first; only when it does not
 * settle the name is the map searched too, which the map service allows for submitted searches only.
 */
export async function findPlace(
  query: string,
  search: PlaceSearch,
  signal?: AbortSignal,
): Promise<FoundPlace> {
  const local = await search(query, signal, false);
  const known = pickPlace(query, local);
  if (known) return { place: known, suggestions: local };
  const all = await search(query, signal, true);
  return { place: pickPlace(query, all), suggestions: all };
}
