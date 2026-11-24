import { z } from "zod";
import type { Logger } from "../../common/logger.js";
import type { ParsedQuery } from "../../domain/search.js";
import type { GeminiClient } from "../../infrastructure/clients/gemini.client.js";
import { KNOWN_AMENITIES, ROOM_TYPES, type QueryParser } from "./query-parser.js";

const answerSchema = z.object({
  budget: z.number().positive().nullable().optional(),
  district: z.array(z.string()).optional(),
  amenities: z.array(z.string()).optional(),
  roomType: z.string().nullable().optional(),
});

function buildPrompt(query: string): string {
  return [
    "Extract room search filters from this Vietnamese query for rental rooms in Ho Chi Minh City.",
    "Answer with one JSON object only, no markdown, with exactly these keys:",
    '{"budget": number|null (VND per month), "district": string[] (like "Quận 10", "Bình Thạnh"),',
    `"amenities": string[] (only from: ${KNOWN_AMENITIES.join(", ")}),`,
    `"roomType": ${ROOM_TYPES.join("|")}|null}`,
    "Use null or [] when the query does not say.",
    `Query: ${JSON.stringify(query)}`,
  ].join("\n");
}

function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object in answer");
  return JSON.parse(text.slice(start, end + 1));
}

/** Gemini first; any failure (network, timeout, bad JSON) is logged and the fallback parser answers. */
export class GeminiQueryParser implements QueryParser {
  constructor(
    private readonly gemini: GeminiClient,
    private readonly fallback: QueryParser,
    private readonly logger: Logger,
  ) {}

  async parse(query: string): Promise<ParsedQuery> {
    try {
      const answer = answerSchema.parse(
        extractJson(await this.gemini.generateText(buildPrompt(query))),
      );
      return {
        budget: answer.budget ?? null,
        district: answer.district ?? [],
        amenities: (answer.amenities ?? []).filter((a): a is (typeof KNOWN_AMENITIES)[number] =>
          (KNOWN_AMENITIES as readonly string[]).includes(a),
        ),
        roomType: ROOM_TYPES.find((type) => type === answer.roomType) ?? null,
      };
    } catch (error) {
      this.logger.warn({ err: error }, "Gemini query parsing failed, using rule-based parser");
      return this.fallback.parse(query);
    }
  }
}
