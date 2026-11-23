import { Icon } from "./Icon";
import styles from "./Chip.module.css";

interface ChipProps {
  label: string;
  selected?: boolean;
  icon?: string;
  disabled?: boolean;
  onClick?: () => void;
  /** Renders an "x" button; the chip then acts as a removable tag. */
  onRemove?: () => void;
}

export function Chip({ label, selected = false, icon, disabled, onClick, onRemove }: ChipProps) {
  return (
    <span className={`${styles.chip} ${selected ? styles.selected : ""}`}>
      <button
        type="button"
        className={`${styles.main} ${onRemove ? styles.withRemove : ""}`}
        disabled={disabled}
        aria-pressed={onRemove ? undefined : selected}
        onClick={onClick}
      >
        {selected ? (
          <Icon name="check" color="var(--color-accent)" />
        ) : icon ? (
          <Icon name={icon} />
        ) : null}
        {label}
      </button>
      {onRemove && (
        <button
          type="button"
          className={styles.remove}
          aria-label={`Bỏ ${label}`}
          onClick={onRemove}
        >
          <Icon name="close" />
        </button>
      )}
    </span>
  );
}
