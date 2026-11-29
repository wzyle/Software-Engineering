import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Input } from "@/components/ui/Input";
import { usePreferences } from "@/hooks/useStores";
import { formatNumber, parseDigits } from "@/lib/formatters";
import { CRITERIA, IMPORTANCE_LEVELS } from "@/lib/scoring";
import { editBudget } from "../priorityBudget";
import styles from "./Filters.module.css";

interface PrefsBlockProps {
  hasDestination: boolean;
  onAnalyze: () => void;
}

/** Budget and per-criterion importance, plus the button that starts the AI analysis. */
export function PrefsBlock({ hasDestination, onAnalyze }: PrefsBlockProps) {
  const [prefs, setPrefs] = usePreferences();
  const canAnalyze = Boolean(prefs.budget) && hasDestination;

  return (
    <div className={styles.group}>
      <h3 className={`text-small ${styles.groupTitle}`}>Tiêu chí ưu tiên</h3>
      <Input
        label="Ngân sách tối đa (đ/tháng)"
        inputMode="numeric"
        placeholder="4.000.000"
        value={prefs.budget ? formatNumber(prefs.budget) : ""}
        onChange={(event) => setPrefs(editBudget(prefs, parseDigits(event.target.value)))}
      />
      {CRITERIA.map((criterion) => (
        <div key={criterion.key} className={styles.criterion}>
          <span className="text-small">{criterion.label}</span>
          <div className={styles.chips}>
            {IMPORTANCE_LEVELS.map((level) => (
              <Chip
                key={level}
                label={level}
                selected={prefs.importance[criterion.key] === level}
                onClick={() =>
                  setPrefs({
                    ...prefs,
                    importance: { ...prefs.importance, [criterion.key]: level },
                  })
                }
              />
            ))}
          </div>
        </div>
      ))}
      <Button
        variant="primary"
        fullWidth
        iconLeft="auto_awesome"
        disabled={!canAnalyze}
        onClick={onAnalyze}
      >
        Phân tích
      </Button>
      {!canAnalyze && (
        <span className="text-small muted">Cần đặt ngân sách tối đa và điểm đến để phân tích.</span>
      )}
    </div>
  );
}
