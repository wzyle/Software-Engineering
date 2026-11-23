import type { NearMatchInfo } from "../../domain/evaluation.js";

/** A room may exceed the budget by at most 15% to count as a near match. */
export const NEAR_MATCH_MAX_OVER_BUDGET = 1.15;
/** It must be at least 30% closer than the average in-budget room. */
const NEAR_MATCH_MAX_RELATIVE_MINUTES = 0.7;

export interface NearMatchInput {
  price: number;
  minutes: number;
  budget: number;
  /** Commute minutes of every available room that is within budget */
  inBudgetMinutes: readonly number[];
}

/** Port of near() in scoring.js: slightly over budget but clearly closer than the in-budget average. */
export function findNearMatch(input: NearMatchInput): NearMatchInfo | null {
  const { price, minutes, budget, inBudgetMinutes } = input;
  if (price <= budget || price > budget * NEAR_MATCH_MAX_OVER_BUDGET) return null;
  if (inBudgetMinutes.length === 0) return null;

  const average = inBudgetMinutes.reduce((sum, m) => sum + m, 0) / inBudgetMinutes.length;
  if (minutes > average * NEAR_MATCH_MAX_RELATIVE_MINUTES) return null;

  return { overBudget: price - budget, closerByMinutes: Math.round(average - minutes) };
}
