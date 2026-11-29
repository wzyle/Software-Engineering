import { PreferencePrompt } from "@/components/rooms/PreferencePrompt";
import { Icon } from "@/components/ui/Icon";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import type { Evaluation } from "@/types/preferences";
import styles from "./RoomDetails.module.css";

interface ScoreSectionProps {
  evaluation: Evaluation | null;
}

/** AI match breakdown for one room, or a prompt to set criteria when none are applied. */
export function ScoreSection({ evaluation }: ScoreSectionProps) {
  if (!evaluation) return <PreferencePrompt />;

  return (
    <div className={styles.stack}>
      <div className={styles.scoreBox}>
        <div className={styles.scoreHead}>
          <ScoreBadge score={evaluation.total} />
          <span className={styles.bold}>{evaluation.label}</span>
        </div>
        <span className="text-small muted">
          Đáp ứng {evaluation.met}/{evaluation.criteria.length} tiêu chí ưu tiên của bạn
        </span>
      </div>
      <div className={styles.criteria}>
        {evaluation.criteria.map((criterion) => (
          <div key={criterion.key} className={styles.criterion}>
            <div className={styles.criterionHead}>
              <Icon name={criterion.icon} color="var(--color-accent)" />
              <span className={`text-small ${styles.criterionLabel}`}>{criterion.label}</span>
              <b>{criterion.score}/10</b>
            </div>
            <div
              role="progressbar"
              aria-valuenow={criterion.score}
              aria-valuemin={0}
              aria-valuemax={10}
              aria-label={criterion.label}
              className={styles.track}
            >
              <div className={styles.fill} style={{ width: `${criterion.score * 10}%` }} />
            </div>
            <span className="text-small muted">{criterion.reason}</span>
          </div>
        ))}
      </div>
      <p className="text-caption muted">
        Điểm được tính tự động theo tiêu chí bạn đặt, chỉ để tham khảo
      </p>
    </div>
  );
}
