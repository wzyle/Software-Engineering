import { formatNumber } from "../../common/text.js";
import type { Logger } from "../../common/logger.js";
import type { GeminiClient } from "../../infrastructure/clients/gemini.client.js";
import type { ScoredRoom } from "../scoring/room-scorer.js";

export interface ExplainInput {
  rooms: readonly ScoredRoom[];
  bestOverallId: string;
  bestPriceId: string;
  /** null when the search has no destination */
  bestCommuteId: string | null;
}

/** Writes the short Vietnamese explanation shown under a comparison. Must not throw. */
export interface CompareExplainer {
  explain(input: ExplainInput): Promise<string>;
}

function find(input: ExplainInput, id: string): ScoredRoom | undefined {
  return input.rooms.find((scored) => scored.room.id === id);
}

/** Deterministic explanation built from the evaluation data. Always available. */
export class TemplateCompareExplainer implements CompareExplainer {
  async explain(input: ExplainInput): Promise<string> {
    const best = find(input, input.bestOverallId);
    if (!best?.evaluation) return "";
    const strengths = [...best.evaluation.criteria].sort((a, b) => b.score - a.score).slice(0, 2);
    const sentences = [
      `${best.room.title} phù hợp nhất với ưu tiên của bạn (${best.evaluation.total}/100, ${best.evaluation.label.toLowerCase()}): ${strengths.map((c) => c.reason).join("; ")}.`,
    ];

    const cheapest = find(input, input.bestPriceId);
    if (cheapest) {
      sentences.push(
        cheapest.room.id === best.room.id
          ? "Đây cũng là phòng có giá thấp nhất."
          : `${cheapest.room.title} có giá thấp nhất (${formatNumber(cheapest.room.price)}đ/tháng).`,
      );
    }
    const closest = input.bestCommuteId === null ? undefined : find(input, input.bestCommuteId);
    if (closest) {
      sentences.push(
        closest.room.id === best.room.id
          ? "Đây cũng là phòng gần điểm đến nhất."
          : `${closest.room.title} gần điểm đến nhất (khoảng ${Math.round(closest.minutes ?? 0)} phút xe máy).`,
      );
    }
    return sentences.join(" ");
  }
}

const MAX_EXPLANATION_LENGTH = 700;

function buildPrompt(input: ExplainInput): string {
  const rooms = input.rooms.map((scored) => ({
    id: scored.room.id,
    title: scored.room.title,
    pricePerMonth: scored.room.price,
    area: scored.room.area,
    score: scored.evaluation?.total ?? null,
    label: scored.evaluation?.label ?? null,
    reasons: (scored.evaluation?.criteria ?? []).map((c) => c.reason),
    motorbikeMinutes: scored.minutes === null ? null : Math.round(scored.minutes),
  }));
  return [
    "Bạn là trợ lý tìm phòng trọ ở TP.HCM. Dựa CHỈ vào dữ liệu JSON dưới đây, viết 2 đến 3 câu tiếng Việt",
    "giải thích phòng nào phù hợp nhất và vì sao, có nhắc phòng rẻ nhất và gần nhất nếu khác. Không bịa thông tin.",
    "Chỉ trả về đoạn văn, không dùng markdown.",
    JSON.stringify({
      bestOverallId: input.bestOverallId,
      bestPriceId: input.bestPriceId,
      bestCommuteId: input.bestCommuteId,
      rooms,
    }),
  ].join("\n");
}

/** Gemini first; any failure is logged and the template explanation is used instead. */
export class GeminiCompareExplainer implements CompareExplainer {
  constructor(
    private readonly gemini: GeminiClient,
    private readonly fallback: CompareExplainer,
    private readonly logger: Logger,
  ) {}

  async explain(input: ExplainInput): Promise<string> {
    try {
      const text = (await this.gemini.generateText(buildPrompt(input))).trim();
      if (!text) throw new Error("empty explanation");
      return text.slice(0, MAX_EXPLANATION_LENGTH);
    } catch (error) {
      this.logger.warn({ err: error }, "Gemini explanation failed, using the template");
      return this.fallback.explain(input);
    }
  }
}
