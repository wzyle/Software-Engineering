import type { Room } from "../../domain/room.js";
import type {
  Destination,
  Importance,
  NearSnapshotItem,
  SearchFilters,
} from "../../domain/search.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import { findNearMatch, isWithinNearMatchPrice } from "../scoring/near-match.js";
import { canAnalyze, type RoomScorer, type ScoredRoom } from "../scoring/room-scorer.js";
import { matchesFilters } from "./filters.js";

export const MAX_NEAR_MATCHES = 3;
/** Rooms whose trustScore (lowered by reports, UC2.15) is below this go after the others. */
/** New listings start at 100 and scraped ones at 70; each accepted report takes 1 point. */
export const LOW_TRUST_THRESHOLD = 60;

export interface EngineInput {
  /** Upper rent bound; null means no upper limit */
  budget: number | null;
  /** Lowest rent to keep, inclusive */
  minPrice?: number | null;
  filters: SearchFilters;
  importance: Importance;
  destinations: readonly Destination[];
  /** Whether the user asked for the analysis. It also needs a budget and a destination. */
  analyze: boolean;
}

export type NearScoredRoom = ScoredRoom & Pick<NearSnapshotItem, "overBudget" | "closerByMinutes">;

export interface EngineResult {
  results: ScoredRoom[];
  nearMatches: NearScoredRoom[];
}

const compareIds = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/** Without analysis: price ascending, then room id. */
const byPriceThenId = (a: ScoredRoom, b: ScoredRoom) =>
  a.room.price - b.room.price || compareIds(a.room.id, b.room.id);

/** With analysis: evaluation.total descending, then price, then room id. */
const byScoreThenPriceThenId = (a: ScoredRoom, b: ScoredRoom) =>
  (b.evaluation?.total ?? 0) - (a.evaluation?.total ?? 0) || byPriceThenId(a, b);

/** Low-trust rooms last; inside each group the given order stays. */
const lowTrustLast =
  (compare: (a: ScoredRoom, b: ScoredRoom) => number) => (a: ScoredRoom, b: ScoredRoom) =>
    Number(a.room.trustScore < LOW_TRUST_THRESHOLD) -
      Number(b.room.trustScore < LOW_TRUST_THRESHOLD) || compare(a, b);

/** Finds, orders and (when asked) scores the rooms of one search. */
export class SearchEngine {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly scorer: RoomScorer,
  ) {}

  async run(input: EngineInput): Promise<EngineResult> {
    const available = await this.rooms.findAll({ status: "AVAILABLE" });
    const minPrice = input.minPrice ?? 0;
    const matching = available.filter(
      (room) => room.price >= minPrice && matchesFilters(room, input.filters),
    );

    // Comparable rooms: within the budget and matching the same filters. They are the results.
    const { budget } = input;
    const comparable = budget === null ? matching : matching.filter((room) => room.price <= budget);
    const analyzable = canAnalyze(input);

    // Near-match candidates need commutes too, so they are scored in the same pass.
    const candidates: Room[] =
      analyzable && budget !== null
        ? matching.filter((room) => isWithinNearMatchPrice(room.price, budget))
        : [];
    const scored = await this.scorer.scoreRooms([...comparable, ...candidates], input);
    const comparableScored = scored.slice(0, comparable.length);
    const candidatesScored = scored.slice(comparable.length);

    const results = comparableScored.sort(
      lowTrustLast(analyzable ? byScoreThenPriceThenId : byPriceThenId),
    );
    const nearMatches =
      analyzable && budget !== null ? this.nearMatches(results, candidatesScored, budget) : [];
    return { results, nearMatches };
  }

  private nearMatches(
    comparable: readonly ScoredRoom[],
    candidates: readonly ScoredRoom[],
    budget: number,
  ): NearScoredRoom[] {
    const comparableMinutes = comparable.flatMap((s) => (s.minutes === null ? [] : [s.minutes]));
    return candidates
      .flatMap((candidate) => {
        if (candidate.minutes === null) return [];
        const near = findNearMatch({
          price: candidate.room.price,
          minutes: candidate.minutes,
          budget,
          comparableMinutes,
        });
        return near ? [{ ...candidate, ...near }] : [];
      })
      .sort((a, b) => b.closerByMinutes - a.closerByMinutes || compareIds(a.room.id, b.room.id))
      .slice(0, MAX_NEAR_MATCHES);
  }
}
