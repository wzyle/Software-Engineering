import { ROUTES } from "@/app/routes";

export interface NavItem {
  key: "search" | "saved" | "compare";
  label: string;
  icon: string;
  to: string;
  /** Route prefixes that mark this item as the current page. */
  matches: readonly string[];
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    key: "search",
    label: "Tìm phòng",
    icon: "search",
    to: ROUTES.search,
    matches: [ROUTES.search, "/phong"],
  },
  {
    key: "saved",
    label: "Phòng đã lưu",
    icon: "favorite",
    to: ROUTES.saved,
    matches: [ROUTES.saved],
  },
  {
    key: "compare",
    label: "So sánh",
    icon: "compare_arrows",
    to: ROUTES.compare,
    matches: [ROUTES.compare],
  },
];

export function isNavActive(item: NavItem, pathname: string): boolean {
  return item.matches.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
