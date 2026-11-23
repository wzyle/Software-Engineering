import { PreferencePrompt } from "@/components/rooms/PreferencePrompt";
import { Icon } from "@/components/ui/Icon";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import type { Scoring } from "@/hooks/useScoring";
import type { Room } from "@/types/room";
import styles from "./RoomDetails.module.css";

interface ScoreSectionProps {
  room: Room;
  scoring: Scoring;
}

/** AI match breakdown for one room, or a prompt to set criteria when none are applied. */
export function ScoreSection({ room, scoring }: ScoreSectionProps) {
  const evaluation = scoring.evaluate(room);
  if (!evaluation) return <PreferencePrompt />;
  const tradeoff = scoring.tradeoff(room, evaluation);

  return (
    <div className={styles.stack}>
      <div className={styles.scoreBox}>
        <div className={styles.scoreHead}>
          <ScoreBadge score={evaluation.total} />
          <span className={styles.bold}>{evaluation.label}</span>
        </div>
        <span className="text-small muted">
          Đáp ứng {evaluation.met}/4 tiêu chí ưu tiên của bạn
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
      {tradeoff && (
        <div className={styles.scoreBox}>
          <h3 className={`text-small ${styles.bold}`}>Đánh giá đánh đổi</h3>
          <p className={`text-small ${styles.pretty}`}>{tradeoff.sentences.join(" ")}</p>
        </div>
      )}
      <p className="text-caption muted">Phân tích do AI tạo, chỉ để tham khảo</p>
    </div>
  );
}
