import styles from "./ViewModeSwitch.module.css";

export type ViewMode = "all" | "commute" | "amen";

const MODES: ReadonlyArray<{ key: ViewMode; label: string }> = [
  { key: "all", label: "Tất cả thông số" },
  { key: "commute", label: "Tập trung di chuyển" },
  { key: "amen", label: "Chỉ xem tiện ích" },
];

interface ViewModeSwitchProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}

/** Segmented control that highlights (and scrolls to) one section of the comparison. */
export function ViewModeSwitch({ value, onChange }: ViewModeSwitchProps) {
  return (
    <div className={styles.seg} role="radiogroup" aria-label="Chế độ xem">
      {MODES.map((mode) => (
        <button
          key={mode.key}
          data-test={`view-${mode.key}`}
          type="button"
          role="radio"
          aria-checked={value === mode.key}
          onClick={() => onChange(mode.key)}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}
