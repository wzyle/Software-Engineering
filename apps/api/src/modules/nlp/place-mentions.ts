import { PLACE_INDEX, type IndexedPlace } from "../places/place-index.js";
import type { PlaceSuggestion } from "../../infrastructure/clients/geocoding.client.js";
import { plainText } from "./plain-text.js";

/**
 * Finds catalogue places named in a search sentence. Nothing is guessed: a name must follow a
 * proximity word ("gần", "đến", ...), match a whole catalogue name or alias, and point to exactly
 * one place. A Metro station needs the word "ga" or "metro", because bare station names are also
 * ward, district or market names.
 */

interface Token {
  /** Lower case, as typed. */
  raw: string;
  /** Without diacritics. */
  plain: string;
  start: number;
  end: number;
}

interface Phrase {
  tokens: Token[];
  entry: IndexedPlace;
  /** A name with its "TP.HCM" ending removed: only accepted when nothing continues the name. */
  shortened: boolean;
}

function tokenize(text: string): Token[] {
  const lower = text.normalize("NFC").toLowerCase();
  const tokens: Token[] = [];
  for (const match of lower.matchAll(/[\p{L}\p{N}]+/gu)) {
    tokens.push({
      raw: match[0],
      plain: plainText(match[0]),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

/** "đại học" and "ĐH" become one token, and "trường" in front of it is dropped. */
function canonical(tokens: Token[]): Token[] {
  const result: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i] as Token;
    const next = tokens[i + 1];
    if (token.plain === "dai" && next?.plain === "hoc") {
      result.push({ raw: "đh", plain: "dh", start: token.start, end: next.end });
      i++;
    } else result.push(token);
  }
  return result.filter((token, i) => !(token.plain === "truong" && result[i + 1]?.plain === "dh"));
}

const CITY_ENDING = /\s*(?:tp\.?\s*hcm|thành phố hồ chí minh|tphcm)\s*$/i;
const hasStationWord = (label: string) => /^(ga|metro)\s/i.test(label);

const PHRASES: readonly Phrase[] = PLACE_INDEX.flatMap((entry) =>
  entry.labels
    .filter((label) => !entry.isStation || hasStationWord(label))
    .flatMap((label) => {
      const full = { tokens: canonical(tokenize(label)), entry, shortened: false };
      const short = label.replace(CITY_ENDING, "");
      return short === label
        ? [full]
        : [full, { tokens: canonical(tokenize(short)), entry, shortened: true }];
    }),
);

const marks = (word: string) => [...word.normalize("NFD")].sort().join("");

/** Typed with diacritics, a word must carry the same ones: "gia đình" is not "Gia Định". */
function sameWord(typed: Token, label: Token): boolean {
  if (typed.plain !== label.plain) return false;
  return typed.raw === typed.plain || marks(typed.raw) === marks(label.raw);
}

/** Words that may follow a shortened name without making it the name of another place. */
const AFTER_NAME = new Set(
  (
    "va voi hoac co gia duoi tren tu khoang tam o quan q thi can cho khong ko may gac wc bep " +
    "rong phong tro nha re dien max min nhe de minh a ban budget"
  ).split(" "),
);

interface Hit {
  entry: IndexedPlace;
  length: number;
}

function matchAt(tokens: Token[], from: number, text: string): Hit | null {
  let best: Hit | null = null;
  let ambiguous = false;
  for (const phrase of PHRASES) {
    const length = phrase.tokens.length;
    if (length === 0 || from + length > tokens.length) continue;
    if (!phrase.tokens.every((word, i) => sameWord(tokens[from + i] as Token, word))) continue;
    if (phrase.shortened) {
      const last = tokens[from + length - 1] as Token;
      const next = tokens[from + length];
      const punctuated = next ? /[,.;]/.test(text.slice(last.end, next.start)) : true;
      if (next && !punctuated && !AFTER_NAME.has(next.plain) && !/^\d/.test(next.plain)) continue;
    }
    if (!best || length > best.length) {
      best = { entry: phrase.entry, length };
      ambiguous = false;
    } else if (length === best.length && phrase.entry !== best.entry) ambiguous = true;
  }
  return ambiguous ? null : best;
}

/** Words after which a place name is expected. */
const CUES: readonly string[][] = [
  ["gan"],
  ["sat"],
  ["canh"],
  ["quanh"],
  ["den"],
  ["toi"],
  ["hoc", "o"],
  ["hoc", "tai"],
  ["lam", "o"],
  ["lam", "tai"],
  ["viec", "o"],
  ["viec", "tai"],
];
/** Words that may sit between the cue and the name. */
const FILLERS = new Set(["ben", "khu", "vuc", "voi", "cho", "o", "tai"]);
const JOINERS = new Set(["va", "voi", "hoac", "hay"]);

export interface PlaceMentions {
  places: PlaceSuggestion[];
  /** Character ranges of the cue and the names, so they are not read as districts or prices. */
  spans: Array<[start: number, end: number]>;
  /** The lower-cased sentence the spans refer to. */
  text: string;
}

export const MAX_PARSED_DESTINATIONS = 3;

export function findPlaceMentions(query: string): PlaceMentions {
  const text = query.normalize("NFC").toLowerCase();
  const tokens = canonical(tokenize(text));
  const found: IndexedPlace[] = [];
  const spans: PlaceMentions["spans"] = [];

  for (let i = 0; i < tokens.length; i++) {
    const cue = CUES.find((words) => words.every((w, k) => tokens[i + k]?.plain === w));
    if (!cue) continue;
    let from = i + cue.length;
    let hit = matchAt(tokens, from, text);
    // Skip up to two filler words, trying the name before each skip.
    for (
      let skipped = 0;
      !hit && skipped < 2 && FILLERS.has(tokens[from]?.plain ?? "");
      skipped++
    ) {
      hit = matchAt(tokens, ++from, text);
    }
    let spanStart = (tokens[i] as Token).start;
    while (hit) {
      const end = from + hit.length;
      spans.push([spanStart, (tokens[end - 1] as Token).end]);
      if (!found.includes(hit.entry)) found.push(hit.entry);
      // "gần UIT và công viên Tao Đàn", "gần UIT, ĐH Bách Khoa"
      const next = tokens[end];
      if (!next) {
        i = end;
        break;
      }
      const joined = JOINERS.has(next.plain);
      const comma = text.slice((tokens[end - 1] as Token).end, next.start).includes(",");
      from = joined ? end + 1 : end;
      hit = joined || comma ? matchAt(tokens, from, text) : null;
      spanStart = (tokens[from] ?? next).start;
      i = end - 1;
    }
  }

  return {
    places: found.slice(0, MAX_PARSED_DESTINATIONS).map((entry) => ({ ...entry.place })),
    spans,
    text,
  };
}

/** Resolves one place name (for example from Gemini). The whole text must be the name. */
export function resolvePlaceName(name: string): PlaceSuggestion | null {
  const text = name.normalize("NFC").toLowerCase();
  const candidates = [text, text.replace(CITY_ENDING, "")];
  for (const candidate of candidates) {
    const tokens = canonical(tokenize(candidate));
    const hit = matchAt(tokens, 0, candidate);
    if (hit && hit.length === tokens.length) return { ...hit.entry.place };
  }
  return null;
}
