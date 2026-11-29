import type { ParsedQuery } from "../../domain/search.js";
import { findPlaceMentions } from "./place-mentions.js";
import { plainText } from "./plain-text.js";
import { readPriceBounds, type PriceBounds } from "./price-phrases.js";
import { toParsedQuery, type QueryParser } from "./query-parser.js";

/** Display name -> pattern over accent-free lower-case text. */
const AMENITY_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  ["Máy lạnh", /\b(may lanh|dieu hoa)\b/g],
  ["Gác lửng", /\bgac\b/g],
  ["WC riêng", /\b(wc|toilet|nha ve sinh|ve sinh|nvs|nha wc) rieng\b/g],
  ["Bếp riêng", /\bbep\b/g],
  ["Máy giặt", /\bmay giat\b/g],
  ["Giờ giấc tự do", /\bgio giac tu do\b|\bgio tu do\b|\btu do gio giac\b/g],
  ["Chỗ để xe", /\b(cho de xe|giu xe|bai xe|de xe|cho dau xe)\b/g],
];

/** "không cần máy lạnh": the amenity right after these words is not asked for. */
const NEGATION = /\b(khong|ko|khoi|chua)(\s+(can|co|yeu cau|muon|dung|nhat thiet|phai))*\s*$/;

/** Districts of Ho Chi Minh City as people still name them, without the numbered ones. */
const NAMED_DISTRICTS: ReadonlyArray<readonly [string, RegExp]> = [
  ["Bình Thạnh", /\bbinh thanh\b/],
  ["Thủ Đức", /\bthu duc\b/],
  ["Gò Vấp", /\bgo vap\b/],
  ["Phú Nhuận", /\bphu nhuan\b/],
  ["Tân Bình", /\btan binh\b/],
  ["Tân Phú", /\btan phu\b/],
  ["Bình Tân", /\bbinh tan\b/],
  ["Nhà Bè", /\bnha be\b/],
  ["Hóc Môn", /\bhoc mon\b/],
  ["Củ Chi", /\bcu chi\b/],
  ["Bình Chánh", /\bbinh chanh\b/],
  ["Cần Giờ", /\bcan gio\b/],
];

const ROOM_TYPE_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  ["NHA_NGUYEN_CAN", /\b(nha nguyen can|nguyen can)\b/],
  ["KY_TUC_XA", /\b(ky tuc xa|ktx)\b/],
  ["CAN_HO", /\b(can ho|chung cu)\b/],
  // "trở lên", "trở xuống" and "hỗ trợ" lose their diacritics but do not mean a rented room.
  ["PHONG_TRO", /\b(phong tro|nha tro|(?<!ho )tro(?! (len|xuong|lai|di)\b))\b/],
];

const lowerPlain = (text: string) => plainText(text.normalize("NFC").toLowerCase());

export function extractPriceBounds(query: string): PriceBounds {
  const original = query.normalize("NFC").toLowerCase();
  return readPriceBounds(plainText(original), original);
}

/** The upper bound of the rent, or null. */
export function extractBudget(query: string): number | null {
  return extractPriceBounds(query).max;
}

export function extractDistricts(query: string): string[] {
  const text = lowerPlain(query);
  const found: Array<{ name: string; at: number }> = [];
  const numbered = /\bquan\s*(\d{1,2})(?!\d)|(?<![a-z])q\.?\s*(\d{1,2})(?!\d)/g;
  for (const match of text.matchAll(numbered)) {
    const number = Number(match[1] ?? match[2]);
    if (number >= 1 && number <= 12) found.push({ name: `Quận ${number}`, at: match.index });
  }
  const names = [...new Set(found.map(({ name }) => name))];
  for (const [name, pattern] of NAMED_DISTRICTS) if (pattern.test(text)) names.push(name);
  return names;
}

export function extractAmenities(query: string): string[] {
  const text = lowerPlain(query);
  return AMENITY_PATTERNS.filter(([, pattern]) =>
    [...text.matchAll(pattern)].some((match) => !NEGATION.test(text.slice(0, match.index))),
  ).map(([name]) => name);
}

export function extractRoomType(query: string): string | null {
  const text = lowerPlain(query);
  return ROOM_TYPE_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

/** Smallest area asked for, in m². A largest area ("dưới 20m2") cannot be expressed. */
export function extractMinArea(query: string): number | null {
  const text = lowerPlain(query);
  const withUnit = /(\d{2,3})\s*(?:m2|met vuong|m vuong)(?![a-z0-9])/g;
  const withoutUnit = /dien tich\s*(?:tu|tren|toi thieu|it nhat|>=?)\s*(\d{2,3})(?![\d.,])/g;
  for (const pattern of [withUnit, withoutUnit]) {
    for (const match of text.matchAll(pattern)) {
      const before = text.slice(0, match.index);
      if (/(duoi|toi da|khong qua|nho hon|<=?)\s*$/.test(before)) continue;
      return Number(match[1]);
    }
  }
  return null;
}

export function parseQueryByRules(query: string): ParsedQuery {
  const mentions = findPlaceMentions(query);
  // Place names are blanked out: "ĐH Khoa học Tự nhiên cơ sở Thủ Đức" asks for no district.
  const characters = mentions.text.split("");
  for (const [start, end] of mentions.spans) characters.fill(" ", start, end);
  const rest = characters.join("");
  return toParsedQuery({
    price: extractPriceBounds(rest),
    district: extractDistricts(rest),
    amenities: extractAmenities(rest),
    roomType: extractRoomType(rest),
    minArea: extractMinArea(rest),
    places: mentions.places,
  });
}

export class RuleBasedQueryParser implements QueryParser {
  async parse(query: string): Promise<ParsedQuery> {
    return parseQueryByRules(query);
  }
}
