import type { Commute } from "../../domain/commute.js";
import type { Evaluation } from "../../domain/evaluation.js";
import type { Room } from "../../domain/room.js";
import type { Destination, ParsedQuery, Search } from "../../domain/search.js";
import { toRoomSummary, type RoomSummaryDto } from "../rooms/room.mapper.js";

export interface ResultDto {
  room: RoomSummaryDto;
  commutes: Commute[];
  /** null when the search was not analyzed or cannot be scored */
  evaluation: Evaluation | null;
}

export interface NearMatchDto extends ResultDto {
  overBudget: number;
  closerByMinutes: number;
}

export interface SearchResponse {
  searchId: string;
  parsed: Required<ParsedQuery>;
  destinations: Destination[];
  analyzed: boolean;
  results: ResultDto[];
  nearMatches: NearMatchDto[];
}

/**
 * Builds the response from the saved snapshot. Room data is read live (title, status...), but the
 * order, commutes and evaluations are exactly what was saved. A room that no longer exists is skipped.
 */
export function toSearchResponse(search: Search, rooms: ReadonlyMap<string, Room>): SearchResponse {
  const toDto = (item: { roomId: string; commutes: Commute[]; evaluation: Evaluation | null }) => {
    const room = rooms.get(item.roomId);
    return room
      ? { room: toRoomSummary(room), commutes: item.commutes, evaluation: item.evaluation }
      : null;
  };

  return {
    searchId: search.id,
    parsed: {
      budget: search.parsed.budget,
      priceRange: search.parsed.priceRange ?? null,
      district: search.parsed.district,
      amenities: search.parsed.amenities,
      roomType: search.parsed.roomType,
      minArea: search.parsed.minArea ?? null,
      destinations: search.parsed.destinations ?? [],
    },
    destinations: search.destinations.map((destination) => ({ ...destination })),
    analyzed: search.analyzed,
    results: search.results.flatMap((item) => toDto(item) ?? []),
    nearMatches: search.nearMatches.flatMap((item) => {
      const dto = toDto(item);
      return dto
        ? [{ ...dto, overBudget: item.overBudget, closerByMinutes: item.closerByMinutes }]
        : [];
    }),
  };
}
