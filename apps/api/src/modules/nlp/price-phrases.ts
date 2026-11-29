/**
 * Reads the rent bounds from an accent-free, lower-case Vietnamese sentence.
 * "trên 3 triệu" is a lower bound, "dưới 4 triệu" an upper bound, "từ 3 đến 5 triệu" both,
 * "khoảng 3tr5" means 500,000 either side, and a bare amount is an upper bound.
 */

export interface PriceBounds {
  min: number | null;
  max: number | null;
}

export const MIN_PLAUSIBLE_RENT = 300_000;
export const MAX_PLAUSIBLE_RENT = 100_000_000;
export const ABOUT_MARGIN = 500_000;

interface Amount {
  /** VND, or the bare number when there is no unit. */
  value: number;
  /** 1,000,000 or 1,000 when a unit was written, 1 for full numbers, null for a bare number. */
  unit: number | null;
  start: number;
  end: number;
}

const AMOUNT = new RegExp(
  [
    // 3tr5, 3.5 trieu, 3 trieu ruoi, 3 trieu 500
    "(?<m>\\d+(?:[.,]\\d+)?)\\s*(?:trieu|tr|cu)(?:(?<f>\\d{1,3})|\\s(?<g>\\d{3}))?(?![a-z0-9])(?<h>\\s*ruoi)?",
    // 3500k, 3.500 nghin
    "(?<k>\\d{1,3}(?:[.,]\\d{3})+|\\d+)\\s*(?:k|nghin|ngan)(?![a-z0-9])",
    // 3.500.000, 3500000
    "(?<![\\d.,])(?<n>\\d{1,3}(?:[.,]\\d{3}){2,}|\\d{6,9})(?:\\s*(?:dong|vnd|d))?(?![a-z0-9])",
    // a bare number, only meaningful inside a range
    "(?<![\\d.,a-z])(?<b>\\d+(?:[.,]\\d+)?)(?![\\d.,]*\\d|[a-z0-9])",
  ].join("|"),
  "g",
);

function readAmounts(text: string): Amount[] {
  return [...text.matchAll(AMOUNT)].map((match) => {
    const g = match.groups as Record<string, string | undefined>;
    const position = { start: match.index, end: match.index + match[0].length };
    if (g.m !== undefined) {
      const fraction = g.f ?? g.g;
      let millions = Number(g.m.replace(",", "."));
      if (fraction) millions = Number(g.m.replace(",", ".")) + Number(`0.${fraction}`);
      if (g.h) millions += 0.5;
      return { value: Math.round(millions * 1_000_000), unit: 1_000_000, ...position };
    }
    if (g.k !== undefined) {
      return { value: Number(g.k.replace(/[.,]/g, "")) * 1000, unit: 1000, ...position };
    }
    if (g.n !== undefined) {
      return { value: Number(g.n.replace(/[.,]/g, "")), unit: 1, ...position };
    }
    return { value: Number((g.b as string).replace(",", ".")), unit: null, ...position };
  });
}

/** Numbers that are not rent: areas, districts, distances, deposits and utility fees. */
const NOT_RENT_AFTER = /^\s*(?:m2|met|m vuong|km|phut|nguoi|phong|thang|ngay|lau|tang)\b/;
const NOT_RENT_BEFORE =
  /(?:\bquan|\bq\.?|\bphuong|\bp\.|\bcoc|\bdien|\bnuoc|\binternet|\bwifi|\bgui xe|\bgiu xe|\bphi|\bso)\s*(?:la\s*|gia\s*)?$/;

type Direction = "min" | "max" | "about" | null;

const FILLER = "(?:\\s*(?:gia|muc|la|khoang|:))*\\s*";
const endsWith = (words: string) => new RegExp(`(?:${words})${FILLER}$`);

// Order matters: negated forms first ("khong duoi" is a lower bound, "khong qua" an upper one).
const BEFORE: ReadonlyArray<readonly [Direction, RegExp]> = [
  ["min", endsWith("\\b(?:khong|ko) (?:duoi|it hon|thap hon)")],
  ["max", endsWith("\\b(?:khong|ko) (?:qua|hon|tren|vuot|vuot qua)")],
  ["max", endsWith("\\b(?:duoi|toi da|nho hon|thap hon|re hon|it hon|max)|<=?")],
  ["min", endsWith("\\b(?:tren|toi thieu|it nhat|lon hon|cao hon|hon|min)|>=?")],
  ["about", /(?:\b(?:khoang|tam|xap xi|gan)|~)(?:\s*(?:gia|muc|la|:))*\s*$/],
  ["min", endsWith("\\btu")],
  ["max", endsWith("\\b(?:den|toi)")],
];
const AFTER_MIN = /^\s*(?:tro len|tro di|do len)\b/;
const AFTER_MAX = /^\s*(?:tro xuong|tro lai|do lai|do xuong|do ve)\b/;
const RANGE_JOINER = /^\s*(?:den|toi|-|–|—|~)\s*$/;

function direction(before: string, after: string, original: string): Direction {
  if (AFTER_MIN.test(after)) return "min";
  if (AFTER_MAX.test(after)) return "max";
  // "cỡ 3 triệu" means about; "có" (to have) does not.
  if (/\bcỡ\s*$/.test(original)) return "about";
  return BEFORE.find(([, pattern]) => pattern.test(before))?.[0] ?? null;
}

const plausible = (value: number) => value >= MIN_PLAUSIBLE_RENT && value <= MAX_PLAUSIBLE_RENT;

/** `original` is the same sentence with diacritics; positions match `text`. */
export function readPriceBounds(text: string, original: string = text): PriceBounds {
  const amounts = readAmounts(text).filter(
    (a) => !NOT_RENT_AFTER.test(text.slice(a.end)) && !NOT_RENT_BEFORE.test(text.slice(0, a.start)),
  );

  const mins: number[] = [];
  const maxes: number[] = [];
  let previousEnd = 0;
  for (let i = 0; i < amounts.length; i++) {
    const first = amounts[i] as Amount;
    const second = amounts[i + 1];
    const before = text.slice(previousEnd, first.start);

    if (second) {
      const between = text.slice(first.end, second.start);
      const joined =
        RANGE_JOINER.test(between) || (/^\s*va\s*$/.test(between) && /\bgiua\s*$/.test(before));
      const unit = second.unit ?? first.unit;
      if (joined && unit !== null) {
        // "tu 3 den 5 trieu": the bare side takes the unit of the other one.
        const scale = (a: Amount) => (a.unit === null && unit > 1 ? a.value * unit : a.value);
        const pair = [scale(first), scale(second)].map(Math.round);
        if (pair.every(plausible)) {
          mins.push(Math.min(...pair));
          maxes.push(Math.max(...pair));
          previousEnd = second.end;
          i++;
          continue;
        }
      }
    }

    previousEnd = first.end;
    if (first.unit === null || !plausible(first.value)) continue;
    const way = direction(before, text.slice(first.end), original.slice(0, first.start));
    if (way === "min") mins.push(first.value);
    else if (way === "about") {
      mins.push(Math.max(MIN_PLAUSIBLE_RENT, first.value - ABOUT_MARGIN));
      maxes.push(first.value + ABOUT_MARGIN);
    } else maxes.push(first.value);
  }

  const min = mins.length > 0 ? Math.min(...mins) : null;
  const max = maxes.length > 0 ? Math.max(...maxes) : null;
  return min !== null && max !== null && min > max ? { min: max, max: min } : { min, max };
}
