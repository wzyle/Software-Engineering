import type { MatchLabel } from "../../domain/evaluation.js";
import type { CriterionKey, ImportanceLevel } from "../../domain/search.js";

export const CRITERION_LABELS: Record<CriterionKey, string> = {
  budget: "Ngân sách",
  commute: "Di chuyển",
  quiet: "Yên tĩnh",
  traffic: "Tránh tắc đường cao điểm",
};

/** Evaluation order, the same as the prototype. */
export const CRITERION_ORDER: readonly CriterionKey[] = ["budget", "commute", "quiet", "traffic"];

export const IMPORTANCE_WEIGHT: Record<ImportanceLevel, number> = { low: 1, medium: 2, high: 3 };

/** A criterion counts as "met" from this rounded score. */
export const MET_THRESHOLD = 7;

export function matchLabel(total: number): MatchLabel {
  if (total >= 85) return "Rất phù hợp";
  if (total >= 70) return "Phù hợp";
  return "Tạm được";
}
