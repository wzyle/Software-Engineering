import type { CriterionKey, ImportanceLevel } from "./search.js";

export type MatchLabel = "Rất phù hợp" | "Phù hợp" | "Tạm được";

export interface CriterionEvaluation {
  key: CriterionKey;
  label: string;
  /** Integer 0-10 */
  score: number;
  importance: ImportanceLevel;
  reason: string;
}

export interface Evaluation {
  /** 0-100 */
  total: number;
  label: MatchLabel;
  /** Number of criteria with score >= 7 */
  criteriaMet: number;
  criteria: CriterionEvaluation[];
}

export interface NearMatchInfo {
  /** VND per month above the budget */
  overBudget: number;
  /** Minutes closer than the average in-budget room */
  closerByMinutes: number;
}
