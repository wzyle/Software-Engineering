import { normalizeText } from "../../common/text.js";
import {
  CATALOG_METRO_STATIONS,
  CATALOG_PLACES,
  type CatalogEntry,
} from "../../data/geo/catalog.js";
import type { PlaceSuggestion } from "../../infrastructure/clients/geocoding.client.js";
import { isInsideHcm } from "../searches/destination-rules.js";

export interface IndexedPlace {
  place: PlaceSuggestion;
  isStation: boolean;
  /** Names and aliases as written, without any normalisation. */
  labels: string[];
  /** Searchable forms of the names, aliases and the short forms below. */
  nameKeys: string[];
  /** Searchable forms of the address. */
  addressKeys: string[];
}

/** Lower case, no diacritics, punctuation as spaces. */
export function placeKey(text: string): string {
  return normalizeText(text)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** "Đại học X" and "ĐH X" mean the same, so both spellings are searchable. */
export function keyVariants(text: string): string[] {
  const key = placeKey(text);
  const short = key.replace(/\b(truong )?dai hoc\b/g, "dh").replace(/\btruong dh\b/g, "dh");
  return short === key ? [key] : [key, short];
}

const unique = (values: string[]) => [...new Set(values.filter(Boolean))];

/**
 * Short forms people type in the destination box, by catalogue id. Only suggestions use them: the
 * query parser reads `labels`, so a short form shared by two campuses is never guessed there.
 */
const SHORT_FORMS: Readonly<Record<string, readonly string[]>> = {
  hcmut: ["BK", "ĐHBK", "ĐH BK"],
  "hcmus-nguyen-van-cu": ["KHTN", "HCMUS", "ĐHKHTN"],
  "hcmus-thu-duc": ["KHTN", "HCMUS", "ĐHKHTN"],
  uit: ["ĐHCNTT"],
};

/** Stations are shown as "Ga <name>" and are also found without the word "ga". */
export function stationDisplayName(name: string): string {
  return /^ga\s/i.test(name) ? name : `Ga ${name}`;
}

function stationLabels(entry: CatalogEntry): string[] {
  const bare = [entry.name, ...entry.aliases].map((label) =>
    label.replace(/^ga\s+/i, "").replace(/\s+metro$/i, ""),
  );
  return unique(bare.flatMap((label) => [`Ga ${label}`, `Ga Metro ${label}`, `Metro ${label}`]));
}

function toIndexed(entry: CatalogEntry, isStation: boolean): IndexedPlace {
  const name = isStation ? stationDisplayName(entry.name) : entry.name;
  // "Tòa nhà Bitexco (Q.1)" is also known without the part in brackets.
  const withoutBrackets = name.replace(/\s*\([^)]*\)\s*$/, "");
  const labels = unique([
    name,
    withoutBrackets,
    ...entry.aliases,
    ...(isStation ? [entry.name, ...stationLabels(entry)] : []),
  ]);
  return {
    place: { name, address: entry.address, lat: entry.lat, lng: entry.lng },
    isStation,
    labels,
    nameKeys: unique([...labels, ...(SHORT_FORMS[entry.id] ?? [])].flatMap(keyVariants)),
    addressKeys: keyVariants(entry.address),
  };
}

/** Every catalogue place and Metro station inside Ho Chi Minh City: places first, then the line. */
export const PLACE_INDEX: readonly IndexedPlace[] = [
  ...CATALOG_PLACES.map((entry) => toIndexed(entry, false)),
  ...CATALOG_METRO_STATIONS.map((entry) => toIndexed(entry, true)),
].filter(({ place }) => isInsideHcm(place));

/** True when `needle` appears in `key` starting at the beginning of a word. */
const startsWord = (key: string, needle: string) => ` ${key}`.includes(` ${needle}`);

/** Every typed word starts a word of the name, in any order: "khoa bach", "cv tao". */
function hasAllWords(key: string, needle: string): boolean {
  const words = needle.split(" ");
  return words.length > 1 && words.every((word) => startsWord(key, word));
}

/** Lower is better; null means no match. */
function rank(entry: IndexedPlace, needles: readonly string[]): number | null {
  let best: number | null = null;
  for (const needle of needles) {
    let score: number | null = null;
    if (entry.nameKeys.includes(needle)) score = 0;
    else if (entry.nameKeys.some((key) => key.startsWith(needle))) score = 1;
    else if (entry.nameKeys.some((key) => startsWord(key, needle))) score = 2;
    else if (entry.nameKeys.some((key) => hasAllWords(key, needle))) score = 3;
    else if (entry.addressKeys.some((key) => startsWord(key, needle))) score = 4;
    if (score !== null && (best === null || score < best)) best = score;
  }
  return best;
}

/** Searches names, landmarks (aliases) and addresses, with or without diacritics. */
export function searchCatalog(query: string, limit: number): PlaceSuggestion[] {
  const needles = keyVariants(query).filter(Boolean);
  if (needles.length === 0) return [];
  return PLACE_INDEX.flatMap((entry, order) => {
    const score = rank(entry, needles);
    return score === null ? [] : [{ entry, order, score }];
  })
    .sort((a, b) => a.score - b.score || a.order - b.order)
    .slice(0, limit)
    .map(({ entry }) => ({ ...entry.place }));
}
