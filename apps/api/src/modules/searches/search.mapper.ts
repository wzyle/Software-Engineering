import type { Commute } from "../../domain/commute.js";
import type { Evaluation, NearMatchInfo } from "../../domain/evaluation.js";
import type { Destination, ParsedQuery, Search } from "../../domain/search.js";
import type { ScoredRoom } from "../scoring/room-scorer.js";
import { toRoomSummary, type RoomSummaryDto } from "../rooms/room.mapper.js";

export interface ResultDto {
  room: RoomSummaryDto;
  commutes: Commute[];
  evaluation: Evaluation;
}

export interface NearMatchDto extends ResultDto {
  overBudget: number;
  closerByMinutes: number;
}

export interface SearchResponse {
  searchId: string;
  parsed: ParsedQuery;
  destinations: Destination[];
  results: ResultDto[];
  nearMatches: NearMatchDto[];
}

export type NearScoredRoom = ScoredRoom & NearMatchInfo;

export function toResultDto({ room, commutes, evaluation }: ScoredRoom): ResultDto {
  return { room: toRoomSummary(room), commutes, evaluation };
}

export function toSearchResponse(
  search: Search,
  results: readonly ScoredRoom[],
  nearMatches: readonly NearScoredRoom[],
): SearchResponse {
  return {
    searchId: search.id,
    parsed: search.parsed,
    destinations: search.destinations.map((destination) => ({ ...destination })),
    results: results.map(toResultDto),
    nearMatches: nearMatches.map((near) => ({
      ...toResultDto(near),
      overBudget: near.overBudget,
      closerByMinutes: near.closerByMinutes,
    })),
  };
}
