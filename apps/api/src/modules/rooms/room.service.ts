import { AppError } from "../../common/errors.js";
import type { Commute } from "../../domain/commute.js";
import type { Evaluation } from "../../domain/evaluation.js";
import type { Room } from "../../domain/room.js";
import type { Search, SnapshotItem } from "../../domain/search.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import type { SearchRepository } from "../../infrastructure/repositories/search.repository.js";
import { weightedMotorbikeMinutes } from "../commute/weighted-minutes.js";
import type { RoomScorer } from "../scoring/room-scorer.js";
import type { CompareExplainer } from "./compare-explainer.js";
import { toRoomDetails, type RoomDetailsDto } from "./room.mapper.js";
import type { CompareInput } from "./room.schemas.js";

export const MIN_COMPARE_ROOMS = 2;
export const MAX_COMPARE_ROOMS = 4;

export interface RoomDetailsResponse {
  room: RoomDetailsDto;
  commutes?: Commute[];
  /** null when the search was not analyzed */
  evaluation?: Evaluation | null;
}

export type UnavailableReason = "RENTED" | "REMOVED" | "NOT_FOUND";

export interface CompareSummary {
  /** null without evaluations (the search was not analyzed or has no destination) */
  bestOverall: string | null;
  bestPrice: string;
  /** null when the search has no destination */
  bestCommute: string | null;
  /** null without evaluations or without Gemini */
  explanation: string | null;
}

export interface CompareResponse {
  rooms: Array<{ room: RoomDetailsDto; commutes: Commute[]; evaluation: Evaluation | null }>;
  unavailableRooms: Array<{ roomId: string; reason: UnavailableReason }>;
  /** null when fewer than 2 rooms are available */
  summary: CompareSummary | null;
}

export interface ProviderListingItem {
  id: string;
  title: string;
  address: string;
  price: number;
  status: "AVAILABLE" | "RENTED";
}

export interface ProviderListingsResponse {
  items: ProviderListingItem[];
}

export interface RoomServiceDeps {
  rooms: RoomRepository;
  searches: SearchRepository;
  scorer: RoomScorer;
  explainer: CompareExplainer;
  now?: () => Date;
}

interface AvailableRoom {
  room: Room;
  item: SnapshotItem;
}

/** Keeps the first candidate; a later one wins only when it is strictly better (request order breaks ties). */
function pickBest<T>(candidates: readonly T[], isBetter: (a: T, b: T) => boolean): T | undefined {
  let winner: T | undefined;
  for (const candidate of candidates) {
    if (winner === undefined || isBetter(candidate, winner)) winner = candidate;
  }
  return winner;
}

export class RoomService {
  constructor(private readonly deps: RoomServiceDeps) {}

  /** Returns active (AVAILABLE or RENTED) listings owned by the authenticated provider. */
  async listProviderListings(providerId: string): Promise<ProviderListingsResponse> {
    const rooms = await this.deps.rooms.findByProviderId(providerId);
    return {
      items: rooms
        .filter(
          (room): room is Room & { status: "AVAILABLE" | "RENTED" } => room.status !== "REMOVED",
        )
        .map((room) => ({
          id: room.id,
          title: room.title,
          address: room.address,
          price: room.price,
          status: room.status,
        })),
    };
  }

  /** Soft-deletes a listing (status -> REMOVED) if owned by the provider; idempotent if already REMOVED. */
  async removeProviderListing(roomId: string, providerId: string): Promise<void> {
    const result = await this.deps.rooms.removeByProvider(
      roomId,
      providerId,
      this.deps.now ? this.deps.now() : new Date(),
    );
    if (result === "not_found") {
      throw AppError.notFound(`Room not found: ${roomId}`);
    }
  }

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

  /**
   * Compares 2 to 4 distinct rooms of one search using the saved commutes and evaluations. The live
   * room status decides which rooms are compared and which go to unavailableRooms.
   */
  async compare(input: CompareInput): Promise<CompareResponse> {
    const { roomIds } = input;
    if (roomIds.length < MIN_COMPARE_ROOMS || roomIds.length > MAX_COMPARE_ROOMS) {
      throw AppError.unprocessable(
        `Compare needs ${MIN_COMPARE_ROOMS} to ${MAX_COMPARE_ROOMS} rooms, got ${roomIds.length}`,
      );
    }
    if (new Set(roomIds).size !== roomIds.length) {
      throw AppError.unprocessable("roomIds must not contain duplicates");
    }

    const search = await this.findSearch(input.searchId);
    const saved = new Map<string, SnapshotItem>(
      [...search.results, ...search.nearMatches].map((item) => [item.roomId, item]),
    );
    const outside = roomIds.filter((id) => !saved.has(id));
    if (outside.length > 0) {
      throw AppError.unprocessable(`Rooms are not part of the search: ${outside.join(", ")}`);
    }

    const live = new Map((await this.deps.rooms.findByIds(roomIds)).map((r) => [r.id, r]));
    const available: AvailableRoom[] = [];
    const unavailableRooms: CompareResponse["unavailableRooms"] = [];
    for (const roomId of roomIds) {
      const room = live.get(roomId);
      const item = saved.get(roomId);
      if (!item) continue; // unreachable: every id was checked against the search above
      if (!room) unavailableRooms.push({ roomId, reason: "NOT_FOUND" });
      else if (room.status === "AVAILABLE") available.push({ room, item });
      else unavailableRooms.push({ roomId, reason: room.status });
    }

    return {
      rooms: available.map(({ room, item }) => ({
        room: toRoomDetails(room),
        commutes: item.commutes,
        evaluation: item.evaluation,
      })),
      unavailableRooms,
      summary: await this.summarize(search, available),
    };
  }

  private async summarize(
    search: Search,
    available: readonly AvailableRoom[],
  ): Promise<CompareSummary | null> {
    if (available.length < MIN_COMPARE_ROOMS) return null;

    const entries = available.map(({ room, item }) => ({
      room,
      evaluation: item.evaluation,
      minutes: weightedMotorbikeMinutes(item.commutes, search.destinations),
    }));
    const overall = pickBest(
      entries.filter((entry) => entry.evaluation !== null),
      (a, b) => (a.evaluation?.total ?? 0) > (b.evaluation?.total ?? 0),
    );
    const cheapest = pickBest(entries, (a, b) => a.room.price < b.room.price);
    const closest = pickBest(
      entries.filter((entry) => entry.minutes !== null),
      (a, b) => (a.minutes ?? 0) < (b.minutes ?? 0),
    );
    if (!cheapest) return null;

    const explanation = overall
      ? await this.deps.explainer.explain({
          rooms: entries,
          bestOverallId: overall.room.id,
          bestPriceId: cheapest.room.id,
          bestCommuteId: closest?.room.id ?? null,
        })
      : null;
    return {
      bestOverall: overall?.room.id ?? null,
      bestPrice: cheapest.room.id,
      bestCommute: closest?.room.id ?? null,
      explanation,
    };
  }

  private async findSearch(searchId: string): Promise<Search> {
    const search = await this.deps.searches.findById(searchId);
    if (!search) throw AppError.notFound(`Search not found: ${searchId}`);
    return search;
  }
}
