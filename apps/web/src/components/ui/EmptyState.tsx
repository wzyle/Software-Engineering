import { Button, type ButtonVariant } from "./Button";
import { Icon } from "./Icon";
import styles from "./EmptyState.module.css";

interface EmptyStateProps {
  icon?: string;
  message: string;
  actionLabel?: string;
  actionVariant?: ButtonVariant;
  onAction?: () => void;
}

/** One icon, one sentence, one action. Rendered inside a bordered card. */
export function EmptyState({
  icon = "search_off",
  message,
  actionLabel,
  actionVariant = "primary",
  onAction,
}: EmptyStateProps) {
  return (
    <div className={styles.card}>
      <div className={styles.state}>
        <span className={styles.badge}>
          <Icon
            name={icon}
            size={24}
            color="var(--color-accent)"
            style={{ transform: "scale(1.33)" }}
          />
        </span>
        <p className={styles.message}>{message}</p>
        {actionLabel && (
          <Button variant={actionVariant} onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
