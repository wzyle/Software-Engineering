import { z } from "zod";
import type { Logger } from "../../common/logger.js";
import type { ParsedQuery } from "../../domain/search.js";
import type { GeminiClient } from "../../infrastructure/clients/gemini.client.js";
import { MAX_PARSED_DESTINATIONS, resolvePlaceName } from "./place-mentions.js";
import { MAX_PLAUSIBLE_RENT, MIN_PLAUSIBLE_RENT } from "./price-phrases.js";
import { KNOWN_AMENITIES, ROOM_TYPES, toParsedQuery, type QueryParser } from "./query-parser.js";
import { extractDistricts, extractRoomType } from "./rule-based-parser.js";

/** The fixed shape Gemini must answer with. Every key is present; "unknown" is null or []. */
const answerSchema = z.object({
  minPrice: z.number().nullable(),
  maxPrice: z.number().nullable(),
  districts: z.array(z.string()),
  amenities: z.array(z.string()),
  roomType: z.string().nullable(),
  minArea: z.number().nullable(),
  places: z.array(z.string()),
});

const nullable = (type: string) => ({ type: [type, "null"] });
const strings = { type: "array", items: { type: "string" } };

export const QUERY_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    minPrice: nullable("integer"),
    maxPrice: nullable("integer"),
    districts: strings,
    amenities: { type: "array", items: { type: "string", enum: [...KNOWN_AMENITIES] } },
    roomType: { type: ["string", "null"], enum: [...ROOM_TYPES, null] },
    minArea: nullable("number"),
    places: strings,
  },
  required: Object.keys(answerSchema.shape),
};

export function buildQueryPrompt(query: string): string {
  return [
    "Extract search filters from a Vietnamese query (with or without diacritics) for rental rooms in Ho Chi Minh City.",
    "Answer with one JSON object only, no markdown, with exactly these keys:",
    '{"minPrice": integer|null, "maxPrice": integer|null, "districts": string[], "amenities": string[], "roomType": string|null, "minArea": number|null, "places": string[]}',
    "Prices are VND per month (3tr5 = 3500000, 800k = 800000).",
    '"trên X", "từ X trở lên", "tối thiểu X" set minPrice only. "dưới X", "tối đa X", "không quá X" set maxPrice only.',
    '"từ X đến Y" sets both. "khoảng X" or "tầm X" means minPrice X-500000 and maxPrice X+500000. A price with no such word is maxPrice.',
    "Deposits, utility fees, areas, distances and district numbers are not prices.",
    'districts: only districts the room should be in, written like "Quận 10" or "Bình Thạnh". A district that is part of a place name is not one.',
    `amenities: only from ${KNOWN_AMENITIES.join(", ")}. Leave out anything the user does not need ("không cần máy lạnh").`,
    `roomType: one of ${ROOM_TYPES.join(", ")}, or null. Set it only when the query names the type ("phòng trọ", "căn hộ", "ký túc xá"). The plain word "phòng" is null.`,
    "minArea: smallest wanted area in square metres, or null.",
    'places: schools, parks, landmarks or Metro stations the room should be near or the user travels to ("gần ĐH Bách Khoa"). Copy each name as written in the query, keep the word "ga" for a station, at most 3. Never invent a place and do not list districts.',
    "Use null or [] when the query does not say. If the text is not about renting a room, answer with all null and [].",
    `Query: ${JSON.stringify(query)}`,
  ].join("\n");
}

function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object in answer");
  return JSON.parse(text.slice(start, end + 1));
}

const price = (value: number | null) =>
  value !== null && value >= MIN_PLAUSIBLE_RENT && value <= MAX_PLAUSIBLE_RENT
    ? Math.round(value)
    : null;

function roomTypeOf(query: string, answered: string | null): string | null {
  const byRules = extractRoomType(query);
  return byRules && (ROOM_TYPES.find((type) => type === answered) ?? byRules);
}

function toQuery(answer: z.infer<typeof answerSchema>, query: string): ParsedQuery {
  let min = price(answer.minPrice);
  let max = price(answer.maxPrice);
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  const places = answer.places.flatMap((name) => resolvePlaceName(name) ?? []);
  return toParsedQuery({
    price: { min, max },
    // Only names the data uses are kept, in their usual spelling.
    district: [...new Set(answer.districts.flatMap(extractDistricts))],
    amenities: KNOWN_AMENITIES.filter((amenity) => answer.amenities.includes(amenity)),
    // Gemini is not steady here: it sometimes adds PHONG_TRO for the plain word "phòng" (which drops
    // other types) and sometimes leaves it out for "phòng trọ". A type is used only when the rules
    // find one in the sentence; Gemini's own answer wins if it is a known type, else the rules'.
    roomType: roomTypeOf(query, answer.roomType),
    minArea:
      answer.minArea !== null && answer.minArea > 0 && answer.minArea <= 1000
        ? answer.minArea
        : null,
    places: [...new Map(places.map((place) => [place.name, place])).values()].slice(
      0,
      MAX_PARSED_DESTINATIONS,
    ),
  });
}

/** Gemini first; any failure (network, timeout, quota, bad JSON) is logged and the rules answer. */
export class GeminiQueryParser implements QueryParser {
  constructor(
    private readonly gemini: GeminiClient,
    private readonly fallback: QueryParser,
    private readonly logger: Logger,
  ) {}

  async parse(query: string): Promise<ParsedQuery> {
    const started = performance.now();
    const elapsed = () => Math.round(performance.now() - started);
    try {
      const text = await this.gemini.generateText(buildQueryPrompt(query), {
        jsonSchema: QUERY_JSON_SCHEMA,
      });
      const parsed = toQuery(answerSchema.parse(extractJson(text)), query);
      this.logger.debug({ parser: "gemini", ms: elapsed() }, "query parsed");
      return parsed;
    } catch (error) {
      this.logger.warn({ err: error }, "Gemini query parsing failed, using rule-based parser");
      const parsed = await this.fallback.parse(query);
      this.logger.debug(
        { parser: "rules", reason: "gemini failed", ms: elapsed() },
        "query parsed",
      );
      return parsed;
    }
  }
}

/** Used without a Gemini key, so the log still says which parser answered and how fast. */
export class LoggedRuleQueryParser implements QueryParser {
  constructor(
    private readonly rules: QueryParser,
    private readonly logger: Logger,
  ) {}

  async parse(query: string): Promise<ParsedQuery> {
    const started = performance.now();
    const parsed = await this.rules.parse(query);
    this.logger.debug(
      { parser: "rules", reason: "no GEMINI_API_KEY", ms: Math.round(performance.now() - started) },
      "query parsed",
    );
    return parsed;
  }
}
