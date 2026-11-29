import { AppError } from "../../common/errors.js";
import type { Destination, ParsedQuery, PriceRange } from "../../domain/search.js";
import { PLACE_INDEX } from "../places/place-index.js";
import type { PriceBounds } from "../nlp/price-phrases.js";
import { toPriceRange } from "../nlp/query-parser.js";
import type { CreateSearchInput } from "./search.schemas.js";

/** The price bounds written in the request itself. `budget` wins over `priceRange.max`. */
export function explicitBounds(input: CreateSearchInput): PriceBounds {
  const min = input.priceRange?.min ?? null;
  const max = input.budget ?? input.priceRange?.max ?? null;
  if (min !== null && max !== null && min > max) {
    throw AppError.validation("The lower price bound is above the budget");
  }
  return { min, max };
}

/**
 * Each bound of the request wins over the same bound in the query. A bound from the query that
 * contradicts a requested one is dropped.
 */
export function mergePrice(explicit: PriceBounds, parsed: ParsedQuery): PriceBounds {
  let min = explicit.min ?? parsed.priceRange?.min ?? null;
  let max = explicit.max ?? parsed.budget;
  if (min !== null && max !== null && min > max) {
    if (explicit.min === null) min = null;
    else max = null;
  }
  return { min, max };
}

/** The stored range holds whole VND, which the database schema requires. */
export function toStoredRange({ min, max }: PriceBounds): PriceRange | null {
  const whole = (value: number | null) => (value === null ? null : Math.max(1, Math.floor(value)));
  return toPriceRange({ min: whole(min), max: whole(max) });
}

/** Places named in the query as destinations, with the catalogue address and default priority. */
export function fromMentions(places: NonNullable<ParsedQuery["destinations"]>): Destination[] {
  return places.map(({ name, lat, lng }) => ({
    name,
    address: PLACE_INDEX.find(({ place }) => place.name === name)?.place.address ?? "",
    lat,
    lng,
    priority: 1,
  }));
}
