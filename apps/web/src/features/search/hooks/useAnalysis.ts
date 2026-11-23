import { useCallback, useEffect, useRef, useState } from "react";
import { applyPreferences } from "@/hooks/useStores";
import type { Preferences } from "@/types/preferences";
import type { AnalysisStatus } from "@/types/search";

export const ANALYSIS_STEPS = [
  "Đang tính ngân sách...",
  "Đang tính thời gian di chuyển...",
  "Đang đánh giá khu vực...",
] as const;

const STEP_DELAYS_MS = [500, 1000, 1500] as const;

/** Runs the (simulated) three-step AI analysis and records the criteria it ran with. */
export function useAnalysis(prefs: Preferences, destination: string | null) {
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [step, setStep] = useState(0);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const run = useCallback(() => {
    clearTimers();
    setStatus("loading");
    setStep(0);
    timers.current = [
      window.setTimeout(() => setStep(1), STEP_DELAYS_MS[0]),
      window.setTimeout(() => setStep(2), STEP_DELAYS_MS[1]),
      window.setTimeout(() => {
        applyPreferences(prefs, destination);
        setStatus("done");
      }, STEP_DELAYS_MS[2]),
    ];
  }, [clearTimers, prefs, destination]);

  return { status, step, run };
}
