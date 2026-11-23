export type CommuteSource = "routing" | "estimate";

export interface Commute {
  destinationName: string;
  /** Straight-line distance in km */
  distanceKm: number;
  motorbike: { minutes: number; km: number; source: CommuteSource };
  walking: { minutes: number; source: CommuteSource };
  bus: { minutes: number; route: string; source: "estimate" };
  metro: {
    available: boolean;
    minutes: number | null;
    station: string | null;
    source: "estimate";
  };
}
