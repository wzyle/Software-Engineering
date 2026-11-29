import type { Commute } from "./commute.js";
import type { Evaluation } from "./evaluation.js";

export type ImportanceLevel = "low" | "medium" | "high";
export type CriterionKey = "budget" | "commute" | "quiet" | "traffic";

export type Importance = Record<CriterionKey, ImportanceLevel>;

export const DEFAULT_IMPORTANCE: Importance = {
  budget: "medium",
  commute: "medium",
  quiet: "medium",
  traffic: "medium",
};

export interface Destination {
  name: string;
  address: string;
  lat: number;
  lng: number;
  /** 1 to 3, 3 is the highest priority */
  priority: number;
}

/** Rent bounds in VND per month. Inclusivity only matters for a bound that is present. */
export interface PriceRange {
  min: number | null;
  max: number | null;
  minInclusive: boolean;
  maxInclusive: boolean;
}

/** What the query text said. Informational: explicit budget and filters win over it. */
export interface ParsedQuery {
  budget: number | null;
  priceRange?: PriceRange | null;
  district: string[];
  amenities: string[];
  roomType: string | null;
}

/** The filters a search actually used (explicit values, otherwise the parsed ones). */
export interface SearchFilters {
  districts: string[];
  /** Minimum area in m² */
  minArea: number | null;
  amenities: string[];
  roomType: string | null;
}

export interface SnapshotItem {
  roomId: string;
  commutes: Commute[];
  /** null when the search was not analyzed, has no budget, or has no destination */
  evaluation: Evaluation | null;
}

export interface NearSnapshotItem extends SnapshotItem {
  /** VND per month above the budget */
  overBudget: number;
  /** Minutes closer than the average of the comparable rooms */
  closerByMinutes: number;
}

/** A saved search: the request plus the ordered snapshot of what was answered. */
export interface Search {
  id: string;
  userId?: string;
  /** null when the search had no text */
  query: string | null;
  parsed: ParsedQuery;
  /** null means no price limit */
  budget: number | null;
  priceRange?: PriceRange | null;
  importance: Importance;
  destinations: Destination[];
  analyzed: boolean;
  filters: SearchFilters;
  results: SnapshotItem[];
  nearMatches: NearSnapshotItem[];
  createdAt: Date;
  updatedAt: Date;
}
