import type { NearMatchInfo } from "../../domain/evaluation.js";

/** A room may cost up to 115% of the budget to count as a near match. */
export const NEAR_MATCH_MAX_PERCENT_OF_BUDGET = 115;
/** Its motorbike time must be at most 70% of the average of the comparable rooms. */
export const NEAR_MATCH_MAX_PERCENT_OF_AVERAGE = 70;

/** True when `price` is above the budget but at most 15% above it. Integer math, so the edge is exact. */
export function isWithinNearMatchPrice(price: number, budget: number): boolean {
  return price > budget && price * 100 <= budget * NEAR_MATCH_MAX_PERCENT_OF_BUDGET;
}

export interface NearMatchInput {
  price: number;
  /** Motorbike minutes of the room (priority-weighted with several destinations) */
  minutes: number;
  budget: number;
  /** Motorbike minutes of the comparable rooms: within budget and matching the same filters */
  comparableMinutes: readonly number[];
}

/**
 * Near-match rule of scoring.js: slightly over budget (up to 15%) and clearly closer than the
 * comparable rooms (at most 70% of their average motorbike time). closerByMinutes is the average
 * minus the room's minutes, rounded.
 */
export function findNearMatch(input: NearMatchInput): NearMatchInfo | null {
  const { price, minutes, budget, comparableMinutes } = input;
  if (!isWithinNearMatchPrice(price, budget)) return null;
  if (comparableMinutes.length === 0) return null;

  const average = comparableMinutes.reduce((sum, m) => sum + m, 0) / comparableMinutes.length;
  if (minutes * 100 > average * NEAR_MATCH_MAX_PERCENT_OF_AVERAGE) return null;

  return { overBudget: price - budget, closerByMinutes: Math.round(average - minutes) };
}
