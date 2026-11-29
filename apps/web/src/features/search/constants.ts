import type { SortKey } from "@/types/search";

export const DISTRICTS: readonly string[] = [
  "Quận 1",
  "Quận 3",
  "Quận 5",
  "Quận 10",
  "Bình Thạnh",
  "Thủ Đức",
  "Gò Vấp",
];

export { AMENITIES } from "@/data/amenities";

export const PRICE_OPTIONS = [
  { value: 3, label: "Dưới 3 triệu" },
  { value: 4, label: "Dưới 4 triệu" },
  { value: 5, label: "Dưới 5 triệu" },
] as const;

export const AREA_OPTIONS = [
  { value: 20, label: "Từ 20 m²" },
  { value: 25, label: "Từ 25 m²" },
  { value: 30, label: "Từ 30 m²" },
] as const;

export const SORT_OPTIONS: ReadonlyArray<{ key: SortKey; label: string }> = [
  { key: "match", label: "Phù hợp nhất" },
  { key: "price", label: "Giá thấp đến cao" },
  { key: "near", label: "Gần nhất" },
];

/** Shown as a hint in the empty search box. It is never searched on its own. */
export const QUERY_PLACEHOLDER = "Phòng dưới 4 triệu gần ĐH Bách Khoa, có máy lạnh";

/** Maximum rooms in the comparison, mirrored in the dialog copy. */
export const COMPARE_LIMIT = 4;
