import { PLACES } from "@/data/places";
import type { Place } from "@/types/room";

/** Looks up destinations (schools, workplaces). Swap for a geocoding API later. */
export interface PlaceService {
  listPlaces(): readonly Place[];
  /** Finds a place by exact or partial name, null when nothing matches. */
  findPlace(query: string | null | undefined): Place | null;
}

export const mockPlaceService: PlaceService = {
  listPlaces: () => PLACES,
  findPlace(query) {
    if (!query) return null;
    const text = query.trim().toLowerCase();
    return (
      PLACES.find((place) => place.n.toLowerCase() === text) ??
      (text.length > 2
        ? PLACES.find((place) => place.n.toLowerCase().includes(text))
        : undefined) ??
      null
    );
  },
};
