import type { Logger } from "../../common/logger.js";
import type { Evaluation } from "../../domain/evaluation.js";
import type { Room } from "../../domain/room.js";
import type { GeminiClient } from "../../infrastructure/clients/gemini.client.js";

export interface ExplainInput {
  rooms: ReadonlyArray<{
    room: Room;
    evaluation: Evaluation | null;
    /** Priority-weighted motorbike minutes, null without destinations */
    minutes: number | null;
  }>;
  bestOverallId: string;
  bestPriceId: string;
  /** null when the search has no destination */
  bestCommuteId: string | null;
}

/** Writes the short Vietnamese explanation of a comparison. Returns null when it cannot. */
export interface CompareExplainer {
  explain(input: ExplainInput): Promise<string | null>;
}

/** Used when there is no Gemini key: the contract says the explanation is then null. */
export class NoopCompareExplainer implements CompareExplainer {
  async explain(): Promise<string | null> {
    return null;
  }
}

const MAX_EXPLANATION_LENGTH = 700;

function buildPrompt(input: ExplainInput): string {
  const rooms = input.rooms.map(({ room, evaluation, minutes }) => ({
    id: room.id,
    title: room.title,
    pricePerMonth: room.price,
    area: room.area,
    score: evaluation?.total ?? null,
    label: evaluation?.label ?? null,
    reasons: (evaluation?.criteria ?? []).map((c) => c.reason),
    motorbikeMinutes: minutes === null ? null : Math.round(minutes),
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

/** Gemini writes the text. A failure or an empty answer is logged and gives null, never an error. */
export class GeminiCompareExplainer implements CompareExplainer {
  constructor(
    private readonly gemini: GeminiClient,
    private readonly logger: Logger,
  ) {}

  async explain(input: ExplainInput): Promise<string | null> {
    try {
      const text = (await this.gemini.generateText(buildPrompt(input))).trim();
      return text ? text.slice(0, MAX_EXPLANATION_LENGTH) : null;
    } catch (error) {
      this.logger.warn({ err: error }, "Gemini explanation failed, returning null");
      return null;
    }
  }
}
