import { AppError } from "../../common/errors.js";
import type { Commute } from "../../domain/commute.js";
import type { Evaluation } from "../../domain/evaluation.js";
import type { Room } from "../../domain/room.js";
import type { Search } from "../../domain/search.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import type { SearchRepository } from "../../infrastructure/repositories/search.repository.js";
import type { RoomScorer, ScoredRoom } from "../scoring/room-scorer.js";
import type { CompareExplainer } from "./compare-explainer.js";
import {
  toRoomCompare,
  toRoomDetails,
  type RoomCompareDto,
  type RoomDetailsDto,
} from "./room.mapper.js";
import type { CompareInput } from "./room.schemas.js";

export const MIN_COMPARE_ROOMS = 2;
export const MAX_COMPARE_ROOMS = 4;

export interface RoomDetailsResponse {
  room: RoomDetailsDto;
  commutes?: Commute[];
  evaluation?: Evaluation | null;
}

export interface CompareResponse {
  rooms: Array<{ room: RoomCompareDto; commutes: Commute[]; evaluation: Evaluation | null }>;
  summary: {
    bestOverall: string;
    bestPrice: string;
    /** null when the search has no destination */
    bestCommute: string | null;
    explanation: string;
  };
}

export interface RoomServiceDeps {
  rooms: RoomRepository;
  searches: SearchRepository;
  scorer: RoomScorer;
  explainer: CompareExplainer;
}

export class RoomService {
  constructor(private readonly deps: RoomServiceDeps) {}

  /**
   * 404 when the room is unknown or REMOVED, or the search is unknown; 410 when the room is RENTED.
   * With a searchId the commutes and the evaluation come from the saved snapshot; a room that is not
   * in the snapshot is calculated with the destinations of the search. The evaluation is null when
   * the search was not analyzed.
   */
  async getDetails(roomId: string, searchId: string | undefined): Promise<RoomDetailsResponse> {
    const room = await this.deps.rooms.findById(roomId);
    if (!room || room.status === "REMOVED") throw AppError.notFound(`Room not found: ${roomId}`);
    if (room.status === "RENTED") throw AppError.roomRented(`Room is rented: ${roomId}`);

    const response: RoomDetailsResponse = { room: toRoomDetails(room) };
    if (searchId === undefined) return response;

    const search = await this.findSearch(searchId);
    const saved =
      search.results.find((item) => item.roomId === room.id) ??
      search.nearMatches.find((item) => item.roomId === room.id);
    if (saved) {
      response.commutes = saved.commutes;
      response.evaluation = saved.evaluation;
      return response;
    }

    const [scored] = await this.deps.scorer.scoreRooms([room], {
      budget: search.budget,
      importance: search.importance,
      destinations: search.destinations,
      analyze: search.analyzed,
    });
    response.commutes = scored?.commutes ?? [];
    response.evaluation = scored?.evaluation ?? null;
    return response;
  }

  async compare(input: CompareInput): Promise<CompareResponse> {
    const roomIds = input.roomIds;
    if (new Set(roomIds).size !== roomIds.length) {
      throw AppError.unprocessable("roomIds must not contain duplicates");
    }
    if (roomIds.length < MIN_COMPARE_ROOMS || roomIds.length > MAX_COMPARE_ROOMS) {
      throw AppError.unprocessable(
        `Compare needs ${MIN_COMPARE_ROOMS} to ${MAX_COMPARE_ROOMS} rooms, got ${roomIds.length}`,
      );
    }
    const search = await this.findSearch(input.searchId);
    const rooms = await Promise.all(roomIds.map((id) => this.findVisibleRoom(id)));
    const scored = await this.deps.scorer.scoreRooms(rooms, { ...search, analyze: true });

    const bestOverall = pickBest(
      scored,
      (a, b) => (b.evaluation?.total ?? 0) - (a.evaluation?.total ?? 0),
    );
    const bestPrice = pickBest(scored, (a, b) => a.room.price - b.room.price);
    const withCommute = scored.filter((s) => s.minutes !== null);
    const bestCommute =
      withCommute.length === 0
        ? null
        : pickBest(withCommute, (a, b) => (a.minutes ?? 0) - (b.minutes ?? 0));

    const explanation = await this.deps.explainer.explain({
      rooms: scored,
      bestOverallId: bestOverall.room.id,
      bestPriceId: bestPrice.room.id,
      bestCommuteId: bestCommute?.room.id ?? null,
    });

    return {
      rooms: scored.map(({ room, commutes, evaluation }) => ({
        room: toRoomCompare(room),
        commutes,
        evaluation,
      })),
      summary: {
        bestOverall: bestOverall.room.id,
        bestPrice: bestPrice.room.id,
        bestCommute: bestCommute?.room.id ?? null,
        explanation,
      },
    };
  }

  /** A room that does not exist or was REMOVED is "not found". */
  private async findVisibleRoom(roomId: string): Promise<Room> {
    const room = await this.deps.rooms.findById(roomId);
    if (!room || room.status === "REMOVED") throw AppError.notFound(`Room not found: ${roomId}`);
    return room;
  }

  private async findSearch(searchId: string): Promise<Search> {
    const search = await this.deps.searches.findById(searchId);
    if (!search) throw AppError.notFound(`Search not found: ${searchId}`);
    return search;
  }
}

/** First room by the comparator; ties keep the earlier room, so the answer is deterministic. */
function pickBest(
  scored: readonly ScoredRoom[],
  compare: (a: ScoredRoom, b: ScoredRoom) => number,
): ScoredRoom {
  const [first, ...rest] = scored;
  if (!first) throw new Error("pickBest needs at least one room");
  return rest.reduce((best, candidate) => (compare(candidate, best) < 0 ? candidate : best), first);
}
