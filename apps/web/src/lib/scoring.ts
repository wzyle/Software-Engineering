import type {
  AppliedPreferences,
  Criterion,
  ImportanceLevel,
  Preferences,
} from "@/types/preferences";

export const CRITERIA: readonly Criterion[] = [
  { key: "budget", label: "Ngân sách", icon: "payments" },
  { key: "commute", label: "Di chuyển", icon: "two_wheeler" },
  { key: "quiet", label: "Yên tĩnh", icon: "volume_off" },
  { key: "traffic", label: "Tránh tắc đường cao điểm", icon: "traffic" },
];

export const IMPORTANCE_LEVELS: readonly ImportanceLevel[] = ["Thấp", "Vừa", "Cao"];
export const DEFAULT_PREFERENCES: Preferences = {
  budget: null,
  importance: { budget: "Vừa", commute: "Vừa", quiet: "Vừa", traffic: "Vừa" },
};

export function isAnalysisFresh(
  destination: string | null,
  prefs: Preferences,
  applied: AppliedPreferences | null,
): boolean {
  return Boolean(
    applied &&
    prefs.budget &&
    destination &&
    applied.destination === destination &&
    applied.budget === prefs.budget &&
    CRITERIA.every(({ key }) => applied.importance[key] === prefs.importance[key]),
  );
}
