export type CriterionKey = "budget" | "commute" | "quiet" | "traffic";
export type ImportanceLevel = "Thấp" | "Vừa" | "Cao";

export interface Criterion {
  key: CriterionKey;
  label: string;
  icon: string;
}

export interface Preferences {
  /** Maximum monthly budget in đ, null when not set */
  budget: number | null;
  /** Set when the user typed the budget; searches then leave it alone. */
  budgetEdited?: boolean;
  importance: Record<CriterionKey, ImportanceLevel>;
}

export interface AppliedPreferences extends Preferences {
  destination: string | null;
}

export interface CriterionScore extends Criterion {
  /** Rounded score 0–10 */
  score: number;
  raw: number;
  importance: ImportanceLevel;
  reason: string;
}

export type MatchLabel = "Rất phù hợp" | "Phù hợp" | "Tạm được";

export interface Evaluation {
  total: number;
  label: MatchLabel;
  /** Number of criteria scoring at least 7/10 */
  met: number;
  criteria: CriterionScore[];
}

export interface NearMatch {
  /** Amount over budget in đ */
  over: number;
  /** Minutes closer than the in-budget average */
  closer: number;
}
