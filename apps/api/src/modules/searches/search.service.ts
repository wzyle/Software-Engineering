import { AppError } from "../../common/errors.js";
import type { Room } from "../../domain/room.js";
import {
  DEFAULT_IMPORTANCE,
  type Destination,
  type Importance,
  type Search,
} from "../../domain/search.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import type { SearchRepository } from "../../infrastructure/repositories/search.repository.js";
import type { CommuteService } from "../commute/commute.service.js";
import type { QueryParser } from "../nlp/query-parser.js";
import type { RoomScorer } from "../scoring/room-scorer.js";
import { assertValidDestinations } from "./destination-rules.js";
import { EMPTY_PARSED_QUERY, explicitFilters, isEmptyFilters, mergeFilters } from "./filters.js";
import { SearchEngine, type EngineResult } from "./search-engine.js";
import { explicitBounds, fromMentions, mergePrice, toStoredRange } from "./search-input.js";
import { toSearchResponse, type SearchResponse } from "./search.mapper.js";
import type { CreateSearchInput } from "./search.schemas.js";

export interface SearchServiceDeps {
  rooms: RoomRepository;
  searches: SearchRepository;
  scorer: RoomScorer;
  commute: CommuteService;
  parser: QueryParser;
  newId: () => string;
  now: () => Date;
}

export class SearchService {
  private readonly engine: SearchEngine;

  constructor(private readonly deps: SearchServiceDeps) {
    this.engine = new SearchEngine(deps.rooms, deps.scorer);
  }

  async create(input: CreateSearchInput): Promise<SearchResponse> {
    const query = input.query?.trim() || null;
    const explicit = explicitFilters(input.filters);
    const explicitPrice = explicitBounds(input);
    if (
      query === null &&
      explicitPrice.min === null &&
      explicitPrice.max === null &&
      isEmptyFilters(explicit)
    ) {
      throw AppError.validation("Provide at least one of query, budget and filters");
    }
    assertValidDestinations(input.destinations ?? []);

    const parsed = query === null ? EMPTY_PARSED_QUERY : await this.deps.parser.parse(query);
    const price = mergePrice(explicitPrice, parsed);
    const priceRange = toStoredRange(price);
    const budget = price.max;
    const filters = mergeFilters(explicit, parsed);
    const mentioned = parsed.destinations ?? [];
    if (budget === null && price.min === null && isEmptyFilters(filters) && !mentioned.length) {
      throw AppError.queryNotUnderstood(
        "Could not find a price, a district, an amenity, a room type or a known place in the query",
      );
    }
    // A request without the destinations field takes the places named in the query. A list that
    // was sent, even an empty one, wins.
    const destinations: Destination[] = input.destinations ?? fromMentions(mentioned);
    assertValidDestinations(destinations);

    const now = this.deps.now();
    const importance: Importance = { ...DEFAULT_IMPORTANCE, ...input.importance };
    const search: Search = {
      id: this.deps.newId(),
      query,
      // The price in `parsed` is the one the search used: a requested bound replaces the one read
      // from the query.
      parsed: { ...parsed, budget: priceRange?.max ?? null, priceRange },
      budget,
      priceRange,
      importance,
      destinations,
      analyzed: input.analyze ?? false,
      filters,
      results: [],
      nearMatches: [],
      createdAt: now,
      updatedAt: now,
    };
    return this.recalculate(search, now);
  }

  /** Returns the saved snapshot. Nothing is recalculated and no routing service is called. */
  async get(searchId: string): Promise<SearchResponse> {
    const search = await this.find(searchId);
    const ids = [...search.results, ...search.nearMatches].map((item) => item.roomId);
    const rooms = await this.deps.rooms.findByIds(ids);
    return toSearchResponse(search, new Map(rooms.map((room) => [room.id, room])));
  }

  async replaceDestinations(
    searchId: string,
    destinations: readonly Destination[],
  ): Promise<SearchResponse> {
    assertValidDestinations(destinations);
    const search = await this.find(searchId);
    const updated: Search = { ...search, destinations: [...destinations] };
    const now = this.deps.now();
    return search.analyzed
      ? this.recalculate(updated, now)
      : this.recalculateCommutesOnly(updated, now);
  }

  private async find(searchId: string): Promise<Search> {
    const search = await this.deps.searches.findById(searchId);
    if (!search) throw AppError.notFound(`Search not found: ${searchId}`);
    return search;
  }

  /**
   * Not analyzed: the saved rooms and their order stay, only their commutes are recalculated.
   * With no destination the commutes are []. There is never an evaluation or a near match.
   */
  private async recalculateCommutesOnly(search: Search, now: Date): Promise<SearchResponse> {
    const savedRooms = await this.deps.rooms.findByIds(search.results.map((item) => item.roomId));
    const commutes = await this.deps.commute.commutesForRooms(savedRooms, search.destinations);
    const saved: Search = {
      ...search,
      results: savedRooms.map((room) => ({
        roomId: room.id,
        commutes: commutes.get(room.id) ?? [],
        evaluation: null,
      })),
      nearMatches: [],
      updatedAt: now,
    };
    await this.deps.searches.save(saved);
    return toSearchResponse(saved, new Map(savedRooms.map((room) => [room.id, room])));
  }

  /** Runs the search for the stored parameters, saves the new snapshot and builds the response. */
  private async recalculate(search: Search, now: Date): Promise<SearchResponse> {
    const outcome = await this.engine.run({
      budget: search.budget,
      minPrice: search.priceRange?.min ?? null,
      filters: search.filters,
      importance: search.importance,
      destinations: search.destinations,
      analyze: search.analyzed,
    });
    const saved: Search = { ...search, ...toSnapshot(outcome), updatedAt: now };
    await this.deps.searches.save(saved);

    const rooms = new Map<string, Room>(
      [...outcome.results, ...outcome.nearMatches].map((item) => [item.room.id, item.room]),
    );
    return toSearchResponse(saved, rooms);
  }
}

function toSnapshot(outcome: EngineResult): Pick<Search, "results" | "nearMatches"> {
  return {
    results: outcome.results.map(({ room, commutes, evaluation }) => ({
      roomId: room.id,
      commutes,
      evaluation,
    })),
    nearMatches: outcome.nearMatches.map((near) => ({
      roomId: near.room.id,
      commutes: near.commutes,
      evaluation: near.evaluation,
      overBudget: near.overBudget,
      closerByMinutes: near.closerByMinutes,
    })),
  };
}
