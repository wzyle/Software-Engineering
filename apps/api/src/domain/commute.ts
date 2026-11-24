export type CommuteSource = "routing" | "estimate";

/** One result per destination. The list is empty when the search has no destination. */
export interface Commute {
  destinationName: string;
  /** Straight-line distance in km */
  distanceKm: number;
  motorbike: {
    minutes: number;
    km: number;
    source: CommuteSource;
    /** true when a routed value was read from the cache */
    fromCache: boolean;
  };
  walking: { minutes: number; source: CommuteSource; fromCache: boolean };
  /** Always an estimate: the routing service has no public transport. */
  bus: { minutes: number; route: string; source: "estimate" };
  /** minutes and station are null when no station is within 1.3 km of the room or the destination. */
  metro: {
    available: boolean;
    minutes: number | null;
    station: string | null;
    source: "estimate";
  };
}
