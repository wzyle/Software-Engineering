import styles from "./ScoreBadge.module.css";

interface ScoreBadgeProps {
  score: number;
  max?: number;
  size?: "sm" | "md";
}

export function ScoreBadge({ score, max = 100, size = "md" }: ScoreBadgeProps) {
  return (
    <span
      aria-label={`Điểm phù hợp ${score} trên ${max}`}
      className={`${styles.badge} ${size === "sm" ? styles.sm : ""}`}
    >
      {score}/{max}
    </span>
  );
}
