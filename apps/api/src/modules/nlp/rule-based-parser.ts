import { normalizeText } from "../../common/text.js";
import type { ParsedQuery } from "../../domain/search.js";
import type { QueryParser } from "./query-parser.js";

const MIN_PLAUSIBLE_BUDGET = 300_000;
const MAX_PLAUSIBLE_BUDGET = 100_000_000;

/** Display name -> pattern over accent-free lower-case text. */
const AMENITY_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  ["Máy lạnh", /\b(may lanh|dieu hoa)\b/],
  ["Gác lửng", /\bgac\b/],
  ["WC riêng", /\b(wc|toilet|nha ve sinh|ve sinh) rieng\b/],
  ["Bếp riêng", /\bbep\b/],
  ["Máy giặt", /\bmay giat\b/],
  ["Giờ giấc tự do", /\bgio giac tu do\b|\bgio tu do\b|\btu do gio giac\b/],
  ["Chỗ để xe", /\b(cho de xe|giu xe|bai xe|de xe|cho dau xe)\b/],
];

const NAMED_DISTRICTS: ReadonlyArray<readonly [string, RegExp]> = [
  ["Bình Thạnh", /\bbinh thanh\b/],
  ["Thủ Đức", /\bthu duc\b/],
  ["Gò Vấp", /\bgo vap\b/],
  ["Phú Nhuận", /\bphu nhuan\b/],
  ["Tân Bình", /\btan binh\b/],
  ["Tân Phú", /\btan phu\b/],
  ["Bình Tân", /\bbinh tan\b/],
];

const ROOM_TYPE_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  ["NHA_NGUYEN_CAN", /\b(nha nguyen can|nguyen can)\b/],
  ["KY_TUC_XA", /\b(ky tuc xa|ktx)\b/],
  ["CAN_HO", /\b(can ho|chung cu)\b/],
  ["PHONG_TRO", /\b(phong tro|nha tro|tro)\b/],
];

/** Picks the largest plausible amount mentioned: "3tr5", "3.5 triệu", "3,5tr", "3500k", "3.500.000". */
export function extractBudget(query: string): number | null {
  const text = normalizeText(query);
  const amounts: number[] = [];

  // Millions with a unit. Digits glued after the unit are the fraction: "3tr5" = 3.5, "3tr25" = 3.25.
  for (const match of text.matchAll(
    /(\d+(?:[.,]\d+)?)\s*(?:trieu|tr|cu)(\d{1,2})?(?![a-z0-9])(\s*ruoi)?/g,
  )) {
    const [, whole, fraction, half] = match;
    if (!whole) continue;
    let value = Number(whole.replace(",", "."));
    if (fraction) value = Number(whole) + Number(`0.${fraction}`);
    if (half) value += 0.5;
    amounts.push(Math.round(value * 1_000_000));
  }
  // Thousands: "3500k"
  for (const match of text.matchAll(/(\d+)\s*k(?![a-z0-9])/g)) {
    if (match[1]) amounts.push(Number(match[1]) * 1000);
  }
  // Full numbers: "3500000", "3.500.000", "3,500,000"
  for (const match of text.matchAll(/(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+|\d{6,9})(?![\d.,]*\d)/g)) {
    if (match[1]) amounts.push(Number(match[1].replace(/[.,]/g, "")));
  }

  const plausible = amounts.filter((a) => a >= MIN_PLAUSIBLE_BUDGET && a <= MAX_PLAUSIBLE_BUDGET);
  return plausible.length > 0 ? Math.max(...plausible) : null;
}

export function extractDistricts(query: string): string[] {
  const text = normalizeText(query);
  const found: string[] = [];
  const add = (name: string) => {
    if (!found.includes(name)) found.push(name);
  };
  for (const match of text.matchAll(/\bquan\s*(\d{1,2})(?!\d)|(?<![a-z])q\.?\s*(\d{1,2})(?!\d)/g)) {
    const number = match[1] ?? match[2];
    if (number) add(`Quận ${Number(number)}`);
  }
  for (const [name, pattern] of NAMED_DISTRICTS) if (pattern.test(text)) add(name);
  return found;
}

export function extractAmenities(query: string): string[] {
  const text = normalizeText(query);
  return AMENITY_PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

export function extractRoomType(query: string): string | null {
  const text = normalizeText(query);
  return ROOM_TYPE_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

export function parseQueryByRules(query: string): ParsedQuery {
  return {
    budget: extractBudget(query),
    district: extractDistricts(query),
    amenities: extractAmenities(query),
    roomType: extractRoomType(query),
  };
}

export class RuleBasedQueryParser implements QueryParser {
  async parse(query: string): Promise<ParsedQuery> {
    return parseQueryByRules(query);
  }
}
