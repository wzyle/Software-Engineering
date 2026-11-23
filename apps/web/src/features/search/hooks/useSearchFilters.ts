import { useCallback, useState } from "react";
import type { Amenity, District } from "@/types/room";
import type { SearchFilters } from "@/types/search";
import { DEFAULT_FILTERS, EMPTY_FILTERS } from "../constants";

function toggled<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

export function useSearchFilters() {
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);

  const setPrice = useCallback((price: number | null) => setFilters((f) => ({ ...f, price })), []);
  const setArea = useCallback((area: number | null) => setFilters((f) => ({ ...f, area })), []);
  const toggleDistrict = useCallback(
    (district: District) =>
      setFilters((f) => ({ ...f, districts: toggled(f.districts, district) })),
    [],
  );
  const toggleAmenity = useCallback(
    (amenity: Amenity) => setFilters((f) => ({ ...f, amenities: toggled(f.amenities, amenity) })),
    [],
  );
  const clear = useCallback(() => setFilters(EMPTY_FILTERS), []);
  const reset = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  return { filters, setPrice, setArea, toggleDistrict, toggleAmenity, clear, reset };
}

export type SearchFiltersApi = ReturnType<typeof useSearchFilters>;
