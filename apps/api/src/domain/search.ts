export type ImportanceLevel = "low" | "medium" | "high";
export type CriterionKey = "budget" | "commute" | "quiet" | "traffic";

export type Importance = Record<CriterionKey, ImportanceLevel>;

export interface Destination {
  name: string;
  address: string;
  lat: number;
  lng: number;
  /** 1 to 3, 3 is the highest priority */
  priority: number;
}

export interface ParsedQuery {
  budget: number | null;
  district: string[];
  amenities: string[];
  roomType: string | null;
}

export interface Search {
  id: string;
  query: string;
  parsed: ParsedQuery;
  budget: number;
  importance: Importance;
  destinations: Destination[];
  resultRoomIds: string[];
  createdAt: Date;
}
