import type { ParsedQuery, PriceRange } from "../../domain/search.js";
import type { PriceBounds } from "./price-phrases.js";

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

/** Both ends are inclusive: a price must be at least `min` and at most `max`. */
export function toPriceRange({ min, max }: PriceBounds): PriceRange | null {
  return min === null && max === null ? null : { min, max, minInclusive: true, maxInclusive: true };
}

export interface QueryFields {
  price: PriceBounds;
  district: string[];
  amenities: string[];
  roomType: string | null;
  minArea: number | null;
  places: ReadonlyArray<{ name: string; lat: number; lng: number }>;
}

/** The one shape both parsers return. `budget` stays the upper bound, as in the contract. */
export function toParsedQuery(fields: QueryFields): ParsedQuery {
  return {
    budget: fields.price.max,
    priceRange: toPriceRange(fields.price),
    district: fields.district,
    amenities: fields.amenities,
    roomType: fields.roomType,
    minArea: fields.minArea,
    destinations: fields.places.map(({ name, lat, lng }) => ({ name, lat, lng })),
  };
}
