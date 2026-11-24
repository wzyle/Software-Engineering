import type { Room } from "../../domain/room.js";
import type {
  Destination,
  Importance,
  NearSnapshotItem,
  SearchFilters,
} from "../../domain/search.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import type { RoomScorer, ScoredRoom } from "../scoring/room-scorer.js";
import { matchesFilters } from "./filters.js";

export interface EngineInput {
  /** null means no price limit */
  budget: number | null;
  filters: SearchFilters;
  importance: Importance;
  destinations: readonly Destination[];
  analyze: boolean;
}

export interface EngineResult {
  results: ScoredRoom[];
  nearMatches: Array<ScoredRoom & Pick<NearSnapshotItem, "overBudget" | "closerByMinutes">>;
}

const compareIds = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/** Order rooms by price, then by id (used when there is no analysis). */
const byPriceThenId = (a: Room, b: Room) => a.price - b.price || compareIds(a.id, b.id);

/** Finds, orders and (when asked) scores the rooms of one search. */
export class SearchEngine {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly scorer: RoomScorer,
  ) {}

  async run(input: EngineInput): Promise<EngineResult> {
    const available = await this.rooms.findAll({ status: "AVAILABLE" });
    const matching = available.filter((room) => matchesFilters(room, input.filters));
    const { budget } = input;
    const withinBudget =
      budget === null ? matching : matching.filter((room) => room.price <= budget);

    const scored = await this.scorer.scoreRooms(withinBudget, { ...input, analyze: false });
    const results = scored.sort((a, b) => byPriceThenId(a.room, b.room));
    return { results, nearMatches: [] };
  }
}
