import type { TripDestination } from "@/lib/destinations";
import type { SearchFilters } from "@/types/search";
import type { CreateSearchInput, SearchResponse } from "@/services/searchApi";

/** A budget high enough to keep every room, for searches without any condition. */
export const BROWSE_BUDGET = 1_000_000_000;
const MILLION = 1_000_000;

export const EMPTY_FILTERS: SearchFilters = {
  minPrice: null,
  price: null,
  districts: [],
  area: null,
  amenities: [],
  roomType: null,
};

const toMillions = (value: number | null | undefined) =>
  value === null || value === undefined ? null : value / MILLION;

/** The upper price of a search. The budget sent to keep every room is not a price limit. */
export function upperPrice(parsed: SearchResponse["parsed"]): number | null {
  const max = parsed.priceRange?.max ?? parsed.budget;
  return max !== null && max < BROWSE_BUDGET ? max : null;
}

/** The filter chips that express the conditions the API used. Nothing is left out. */
export function filtersFromParsed(parsed: SearchResponse["parsed"] | undefined): SearchFilters {
  if (!parsed) return EMPTY_FILTERS;
  return {
    minPrice: toMillions(parsed.priceRange?.min),
    price: toMillions(upperPrice(parsed)),
    districts: [...parsed.district],
    area: parsed.minArea ?? null,
    amenities: [...parsed.amenities],
    roomType: parsed.roomType,
  };
}

const positive = (value: unknown) => (typeof value === "number" && value > 0 ? value : null);
const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

/** Reads the filters kept in the page address. */
export function readFilters(value: string | null): SearchFilters | null {
  if (!value) return null;
  try {
    const raw = JSON.parse(value) as Record<string, unknown>;
    return {
      minPrice: positive(raw.minPrice),
      price: positive(raw.price),
      area: positive(raw.area),
      districts: strings(raw.districts),
      amenities: strings(raw.amenities),
      roomType: typeof raw.roomType === "string" ? raw.roomType : null,
    };
  } catch {
    return null;
  }
}

/** Sets the upper price and drops a lower bound that would contradict it. */
export function withMaxPrice(filters: SearchFilters, price: number | null): SearchFilters {
  const keepMin = price === null || filters.minPrice === null || filters.minPrice <= price;
  return { ...filters, price, minPrice: keepMin ? filters.minPrice : null };
}

export interface SearchBodyInput {
  text: string;
  /** Set once the user touched the filter chips: they then describe every condition. */
  filters: SearchFilters | null;
  /** The budget of the priority panel, used when analyzing. */
  priorityBudget: number | null;
  analyze: boolean;
  importance?: CreateSearchInput["importance"];
  /** Undefined lets the API take the places named in the text. */
  destinations: readonly TripDestination[] | undefined;
}

export const toApiDestination = (place: TripDestination) => ({
  name: place.n,
  address: place.a,
  lat: place.lat,
  lng: place.lng,
  priority: place.priority,
});

export function buildSearchBody(input: SearchBodyInput): CreateSearchInput {
  const { filters, analyze } = input;
  const text = input.text.trim();
  const priorityBudget = analyze ? input.priorityBudget : null;
  const common = {
    analyze,
    ...(input.importance && { importance: input.importance }),
    ...(input.destinations && { destinations: input.destinations.map(toApiDestination) }),
  };

  if (!filters) {
    // An empty box searches without any condition; no example sentence is sent.
    if (!text) return { ...common, budget: priorityBudget ?? BROWSE_BUDGET };
    return { ...common, query: text, ...(priorityBudget && { budget: priorityBudget }) };
  }

  const max = priorityBudget ?? (filters.price ? Math.round(filters.price * MILLION) : null);
  const wantedMin = filters.minPrice ? Math.round(filters.minPrice * MILLION) : null;
  const min = wantedMin !== null && max !== null && wantedMin > max ? null : wantedMin;
  const hasFilter = Boolean(
    filters.districts.length || filters.amenities.length || filters.area || filters.roomType,
  );
  const budget = max ?? (min === null && !hasFilter ? BROWSE_BUDGET : null);
  return {
    ...common,
    ...(budget !== null && { budget }),
    ...(min !== null && { priceRange: { min } }),
    ...(hasFilter && {
      filters: {
        districts: filters.districts,
        minArea: filters.area,
        amenities: filters.amenities,
        roomType: filters.roomType,
      },
    }),
  };
}
