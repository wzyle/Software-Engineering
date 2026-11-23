import type { Amenity, District } from "./room";

export type SortKey = "match" | "price" | "near";

export interface SearchFilters {
  /** Max price in millions of đ */
  price: number | null;
  districts: District[];
  /** Min area in m² */
  area: number | null;
  amenities: Amenity[];
}

export type AnalysisStatus = "idle" | "loading" | "done";
