import { AppError } from "../../common/errors.js";
import type { Destination, Search } from "../../domain/search.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import type { SearchRepository } from "../../infrastructure/repositories/search.repository.js";
import type { QueryParser } from "../nlp/query-parser.js";
import { findNearMatch } from "../scoring/near-match.js";
import type { RoomScorer, ScoredRoom } from "../scoring/room-scorer.js";
import { assertValidDestinations } from "./destination-rules.js";
import { matchesParsedQuery } from "./room-filter.js";
import { toSearchResponse, type NearScoredRoom, type SearchResponse } from "./search.mapper.js";
import type { CreateSearchInput } from "./search.schemas.js";

const MAX_NEAR_MATCHES = 3;

/** Last tie-break so the order does not depend on how a repository returns rooms. */
const compareIds = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

export interface SearchServiceDeps {
  rooms: RoomRepository;
  searches: SearchRepository;
  scorer: RoomScorer;
  parser: QueryParser;
  newId: () => string;
  now: () => Date;
}

export class SearchService {
  constructor(private readonly deps: SearchServiceDeps) {}

  async create(input: CreateSearchInput): Promise<SearchResponse> {
    assertValidDestinations(input.destinations);
    const parsed = await this.deps.parser.parse(input.query);
    const search: Search = {
      id: this.deps.newId(),
      query: input.query,
      parsed,
      budget: input.budget,
      importance: input.importance,
      destinations: input.destinations,
      resultRoomIds: [],
      createdAt: this.deps.now(),
    };
    return this.runAndSave(search);
  }

  async get(searchId: string): Promise<SearchResponse> {
    const search = await this.find(searchId);
    const { response } = await this.run(search);
    return response;
  }

  async replaceDestinations(
    searchId: string,
    destinations: readonly Destination[],
  ): Promise<SearchResponse> {
    assertValidDestinations(destinations);
    const search = await this.find(searchId);
    return this.runAndSave({ ...search, destinations: [...destinations] });
  }

  private async find(searchId: string): Promise<Search> {
    const search = await this.deps.searches.findById(searchId);
    if (!search) throw AppError.notFound(`Search not found: ${searchId}`);
    return search;
  }

  private async runAndSave(search: Search): Promise<SearchResponse> {
    const { response, resultRoomIds } = await this.run(search);
    await this.deps.searches.save({ ...search, resultRoomIds });
    return response;
  }

  /** Scores every available room once, then splits them into results and near matches. */
  private async run(
    search: Search,
  ): Promise<{ response: SearchResponse; resultRoomIds: string[] }> {
    const available = await this.deps.rooms.findAll({ status: "AVAILABLE" });
    const scored = await this.deps.scorer.scoreRooms(available, search);
    const matching = scored.filter((s) => matchesParsedQuery(s.room, search.parsed));

    const inBudget = (s: ScoredRoom) => s.room.price <= search.budget;
    const results = matching
      .filter(inBudget)
      .sort(
        (a, b) =>
          b.evaluation.total - a.evaluation.total ||
          a.room.price - b.room.price ||
          compareIds(a.room.id, b.room.id),
      );

    const nearMatches = this.findNearMatches(search, scored, matching);
    return {
      response: toSearchResponse(search, results, nearMatches),
      resultRoomIds: results.map((s) => s.room.id),
    };
  }

  private findNearMatches(
    search: Search,
    allScored: readonly ScoredRoom[],
    matching: readonly ScoredRoom[],
  ): NearScoredRoom[] {
    if (search.destinations.length === 0) return [];
    const inBudgetMinutes = allScored
      .filter((s) => s.room.price <= search.budget)
      .flatMap((s) => (s.minutes === null ? [] : [s.minutes]));

    return matching
      .flatMap((scoredRoom) => {
        if (scoredRoom.minutes === null) return [];
        const near = findNearMatch({
          price: scoredRoom.room.price,
          minutes: scoredRoom.minutes,
          budget: search.budget,
          inBudgetMinutes,
        });
        return near ? [{ ...scoredRoom, ...near }] : [];
      })
      .sort((a, b) => b.closerByMinutes - a.closerByMinutes || compareIds(a.room.id, b.room.id))
      .slice(0, MAX_NEAR_MATCHES);
  }
}
