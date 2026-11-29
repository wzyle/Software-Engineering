import type { SearchFilters } from "@/types/search";

export function countFilters(filters: SearchFilters): number {
  return (
    Number(Boolean(filters.price)) +
    Number(Boolean(filters.minPrice)) +
    Number(Boolean(filters.roomType)) +
    Number(Boolean(filters.area)) +
    filters.districts.length +
    filters.amenities.length
  );
}
