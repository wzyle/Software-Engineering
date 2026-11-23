import type { Commute } from "../../domain/commute.js";
import type { Destination } from "../../domain/search.js";

/**
 * Average motorbike minutes over all destinations, weighted by destination priority.
 * Returns null when there are no destinations (the commute criterion is then skipped).
 */
export function weightedMotorbikeMinutes(
  commutes: readonly Commute[],
  destinations: readonly Pick<Destination, "priority">[],
): number | null {
  let weightSum = 0;
  let total = 0;
  commutes.forEach((commute, index) => {
    const weight = destinations[index]?.priority ?? 1;
    weightSum += weight;
    total += weight * commute.motorbike.minutes;
  });
  return weightSum === 0 ? null : total / weightSum;
}
