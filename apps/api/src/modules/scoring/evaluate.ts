import type { CriterionEvaluation, Evaluation } from "../../domain/evaluation.js";
import type { CriterionKey, Importance } from "../../domain/search.js";
import { formatNumber } from "../../common/text.js";
import {
  CRITERION_LABELS,
  CRITERION_ORDER,
  IMPORTANCE_WEIGHT,
  MET_THRESHOLD,
  matchLabel,
} from "./criteria.js";

export interface ScoringRoom {
  price: number;
  /** 0-10, 10 = very noisy; null when unknown */
  noiseScore: number | null;
  /** 0-10, 10 = heavy peak-hour traffic; null when unknown */
  trafficScore: number | null;
}

export interface CommuteInput {
  /** Motorbike minutes (weighted average when there are several destinations) */
  minutes: number;
  destinationNames: readonly string[];
}

export interface EvaluationInput {
  budget: number;
  importance: Importance;
  /** null when the search has no destination: the commute criterion is skipped */
  commute: CommuteInput | null;
}

const clamp = (x: number) => Math.max(0, Math.min(10, x));

function rawScore(room: ScoringRoom, key: CriterionKey, input: EvaluationInput): number {
  switch (key) {
    case "budget": {
      const ratio = room.price / input.budget;
      return clamp(
        ratio <= 0.8 ? 10 : ratio <= 1 ? 10 - ((ratio - 0.8) / 0.2) * 2 : 8 - (ratio - 1) * 33.3,
      );
    }
    case "commute":
      return clamp(10 - (((input.commute?.minutes ?? 10) - 10) / 35) * 10);
    case "quiet":
      return 10 - (room.noiseScore ?? 5);
    case "traffic":
      return 10 - (room.trafficScore ?? 5);
  }
}

function commuteReason(commute: CommuteInput): string {
  const minutes = Math.round(commute.minutes);
  const [only] = commute.destinationNames;
  return commute.destinationNames.length === 1 && only
    ? `${minutes} phút xe máy đến ${only}`
    : `${minutes} phút xe máy trung bình đến ${commute.destinationNames.length} điểm đến`;
}

function reasonFor(
  room: ScoringRoom,
  key: CriterionKey,
  input: EvaluationInput,
  raw: number,
): string {
  switch (key) {
    case "budget": {
      const diff = input.budget - room.price;
      return diff >= 0
        ? `Giá ${formatNumber(room.price)}đ, thấp hơn ngân sách ${formatNumber(diff)}đ`
        : `Giá ${formatNumber(room.price)}đ, vượt ngân sách ${formatNumber(-diff)}đ`;
    }
    case "commute":
      return input.commute ? commuteReason(input.commute) : "";
    case "quiet":
      return raw >= 7
        ? "Khu vực yên tĩnh, ít tiếng ồn"
        : raw >= 5
          ? "Mức ồn trung bình"
          : "Khu vực khá ồn";
    case "traffic":
      return raw >= 7
        ? "Ít bị tắc đường giờ cao điểm"
        : raw >= 5
          ? "Có lúc đông xe giờ cao điểm"
          : "Thường tắc đường giờ cao điểm";
  }
}

/** Scores one room. Same math as the UI prototype (cscore, reason, evaluate in scoring.js). */
export function evaluateRoom(room: ScoringRoom, input: EvaluationInput): Evaluation {
  const keys = CRITERION_ORDER.filter((key) => {
    if (key === "commute") return input.commute !== null;
    if (key === "quiet") return room.noiseScore !== null;
    if (key === "traffic") return room.trafficScore !== null;
    return true;
  });

  const scored = keys.map((key) => {
    const raw = rawScore(room, key, input);
    const importance = input.importance[key];
    const criterion: CriterionEvaluation = {
      key,
      label: CRITERION_LABELS[key],
      score: Math.round(raw),
      importance,
      reason: reasonFor(room, key, input, raw),
    };
    return { raw, weight: IMPORTANCE_WEIGHT[importance], criterion };
  });

  const weightSum = scored.reduce((sum, c) => sum + c.weight, 0);
  const weighted = scored.reduce((sum, c) => sum + c.weight * c.raw, 0);
  const total = Math.round((100 * weighted) / (10 * weightSum));
  const criteria = scored.map((c) => c.criterion);

  return {
    total,
    label: matchLabel(total),
    criteriaMet: criteria.filter((c) => c.score >= MET_THRESHOLD).length,
    criteria,
  };
}
