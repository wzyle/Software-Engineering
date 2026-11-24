import type { ParsedQuery } from "../../domain/search.js";

/** Turns a free-text search query into structured filters. Must not throw for any input. */
export interface QueryParser {
  parse(query: string): Promise<ParsedQuery>;
}

export const KNOWN_AMENITIES = [
  "Máy lạnh",
  "Gác lửng",
  "WC riêng",
  "Bếp riêng",
  "Máy giặt",
  "Giờ giấc tự do",
  "Chỗ để xe",
] as const;

export const ROOM_TYPES = ["PHONG_TRO", "CAN_HO", "NHA_NGUYEN_CAN", "KY_TUC_XA"] as const;
