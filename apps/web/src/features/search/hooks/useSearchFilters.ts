import type { SearchFilters } from "@/types/search";
import { EMPTY_FILTERS, withMaxPrice } from "../searchRequest";

function toggled<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function useSearchFilters(filters: SearchFilters, change: (next: SearchFilters) => void) {
  return {
    filters,
    setPrice: (price: number | null) => change(withMaxPrice(filters, price)),
    clearMinPrice: () => change({ ...filters, minPrice: null }),
    clearRoomType: () => change({ ...filters, roomType: null }),
    setArea: (area: number | null) => change({ ...filters, area }),
    toggleDistrict: (district: string) =>
      change({ ...filters, districts: toggled(filters.districts, district) }),
    toggleAmenity: (amenity: string) =>
      change({ ...filters, amenities: toggled(filters.amenities, amenity) }),
    clear: () => change(EMPTY_FILTERS),
  };
}

export type SearchFiltersApi = ReturnType<typeof useSearchFilters>;
