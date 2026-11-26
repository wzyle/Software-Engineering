import type { SearchFilters } from "@/types/search";
import { DEFAULT_FILTERS, EMPTY_FILTERS } from "../constants";
import type { Amenity, District } from "@/types/room";

function toggled<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function useSearchFilters(filters: SearchFilters, change: (next: SearchFilters) => void) {
  return {
    filters,
    setPrice: (price: number | null) => change({ ...filters, price }),
    setArea: (area: number | null) => change({ ...filters, area }),
    toggleDistrict: (district: District) =>
      change({ ...filters, districts: toggled(filters.districts, district) }),
    toggleAmenity: (amenity: Amenity) =>
      change({ ...filters, amenities: toggled(filters.amenities, amenity) }),
    clear: () => change(EMPTY_FILTERS),
    reset: () => change(DEFAULT_FILTERS),
  };
}

export type SearchFiltersApi = ReturnType<typeof useSearchFilters>;
