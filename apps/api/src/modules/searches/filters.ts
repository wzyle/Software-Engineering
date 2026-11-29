import { normalizeText } from "../../common/text.js";
import type { Room } from "../../domain/room.js";
import type { ParsedQuery, SearchFilters } from "../../domain/search.js";

export const EMPTY_PARSED_QUERY: ParsedQuery = {
  budget: null,
  priceRange: null,
  district: [],
  amenities: [],
  roomType: null,
  minArea: null,
  destinations: [],
};

export const EMPTY_FILTERS: SearchFilters = {
  districts: [],
  minArea: null,
  amenities: [],
  roomType: null,
};

export interface FilterInput {
  districts?: string[] | null | undefined;
  minArea?: number | null | undefined;
  amenities?: string[] | null | undefined;
  roomType?: string | null | undefined;
}

function cleanList(values: readonly string[] | null | undefined): string[] {
  const seen = new Set<string>();
  for (const value of values ?? []) {
    const trimmed = value.trim();
    if (trimmed) seen.add(trimmed);
  }
  return [...seen];
}

/** Normalizes request filters. An empty list, a missing value or a blank string means "not set". */
export function explicitFilters(input: FilterInput | null | undefined): SearchFilters {
  return {
    districts: cleanList(input?.districts),
    minArea: input?.minArea && input.minArea > 0 ? input.minArea : null,
    amenities: cleanList(input?.amenities),
    roomType: input?.roomType?.trim() || null,
  };
}

/** Explicit filters override the values parsed from the query, field by field. */
export function mergeFilters(explicit: SearchFilters, parsed: ParsedQuery): SearchFilters {
  return {
    districts: explicit.districts.length > 0 ? explicit.districts : parsed.district,
    minArea: explicit.minArea ?? parsed.minArea ?? null,
    amenities: explicit.amenities.length > 0 ? explicit.amenities : parsed.amenities,
    roomType: explicit.roomType ?? parsed.roomType,
  };
}

export function isEmptyFilters(filters: SearchFilters): boolean {
  return (
    filters.districts.length === 0 &&
    filters.minArea === null &&
    filters.amenities.length === 0 &&
    filters.roomType === null
  );
}

/** Any of the districts, at least the minimum area, all of the amenities, the exact room type. */
export function matchesFilters(room: Room, filters: SearchFilters): boolean {
  if (filters.districts.length > 0) {
    const district = normalizeText(room.district);
    if (!filters.districts.some((wanted) => normalizeText(wanted) === district)) return false;
  }
  if (filters.minArea !== null && room.area < filters.minArea) return false;
  if (!filters.amenities.every((amenity) => room.amenities.includes(amenity))) return false;
  if (filters.roomType !== null && room.roomType !== filters.roomType) return false;
  return true;
}
