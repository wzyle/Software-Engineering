import { estimateCommute } from "@/lib/commute";
import type { Evaluation } from "@/types/preferences";
import type { Place, Room } from "@/types/room";
import type { SearchFilters, SortKey } from "@/types/search";

export function countFilters(filters: SearchFilters): number {
  return (
    (filters.price ? 1 : 0) +
    (filters.area ? 1 : 0) +
    filters.districts.length +
    filters.amenities.length
  );
}

export function matchesFilters(room: Room, filters: SearchFilters): boolean {
  return (
    (!filters.price || room.price < filters.price * 1e6) &&
    (filters.districts.length === 0 || filters.districts.includes(room.district)) &&
    (!filters.area || room.area >= filters.area) &&
    filters.amenities.every((amenity) => room.amen.includes(amenity))
  );
}

interface SortContext {
  destination: Place | null;
  evaluate: (room: Room) => Evaluation | null;
}

/** Filters then sorts rooms. "match" falls back to price when scores tie or are unavailable. */
export function filterAndSortRooms(
  rooms: readonly Room[],
  filters: SearchFilters,
  sort: SortKey,
  { destination, evaluate }: SortContext,
): Room[] {
  const score = (room: Room) => evaluate(room)?.total ?? 0;
  const minutes = (room: Room) => (destination ? estimateCommute(room, destination).moto.min : 0);

  return rooms
    .filter((room) => matchesFilters(room, filters))
    .sort((a, b) => {
      if (sort === "price") return a.price - b.price;
      if (sort === "near") return destination ? minutes(a) - minutes(b) : a.price - b.price;
      return score(b) - score(a) || a.price - b.price;
    });
}
