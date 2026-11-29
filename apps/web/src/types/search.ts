export type SortKey = "match" | "price" | "near";

export interface SearchFilters {
  /** Lowest price in millions of đ */
  minPrice: number | null;
  /** Highest price in millions of đ */
  price: number | null;
  districts: string[];
  /** Min area in m² */
  area: number | null;
  amenities: string[];
  roomType: string | null;
}

export type AnalysisStatus = "idle" | "loading" | "done";
