import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { ROUTES } from "@/app/routes";
import { LinkButton } from "@/components/ui/LinkButton";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { formatNumber } from "@/lib/formatters";
import { CRITERIA } from "@/lib/scoring";
import type { Evaluation, Preferences } from "@/types/preferences";
import type { Room } from "@/types/room";
import type { AnalysisStatus } from "@/types/search";
import { ANALYSIS_STEPS } from "../hooks/useAnalysis";
import styles from "./AnalysisPanel.module.css";

export interface TopRoom {
  room: Room;
  evaluation: Evaluation;
}

interface AnalysisPanelProps {
  status: AnalysisStatus;
  step: number;
  roomCount: number;
  prefs: Preferences;
  destinationName: string | null;
  /** Whether an analysis was ever run in this session. */
  hasApplied: boolean;
  fresh: boolean;
  top: readonly TopRoom[];
  nearCount: number;
  onAnalyze: () => void;
  onEditCriteria: () => void;
  onCompareTop: () => void;
}

export function AnalysisPanel({
  status,
  step,
  roomCount,
  prefs,
  destinationName,
  hasApplied,
  fresh,
  top,
  nearCount,
  onAnalyze,
  onEditCriteria,
  onCompareTop,
}: AnalysisPanelProps) {
  if (status === "loading") {
    return (
      <div className={styles.box} role="status" aria-live="polite">
        <div className={styles.loadingTitle}>
          Đang phân tích {roomCount} phòng theo ưu tiên của bạn...
        </div>
        <ul className={styles.steps}>
          {ANALYSIS_STEPS.map(
            (text, index) =>
              index <= step && (
                <li key={text} className="text-small">
                  <Icon
                    name={index < step ? "check_circle" : "more_horiz"}
                    color="var(--color-accent)"
                  />
                  {text}
                </li>
              ),
          )}
        </ul>
      </div>
    );
  }

  const ready = Boolean(prefs.budget) && destinationName !== null;
  if (!ready || !hasApplied) {
    return (
      <div className={`${styles.box} ${styles.row}`}>
        <Icon name="auto_awesome" size={24} color="var(--color-accent)" />
        <span className={styles.text}>
          Đặt tiêu chí ưu tiên và bấm Phân tích để AI đề xuất phòng phù hợp.
        </span>
        <Button variant="secondary" onClick={onEditCriteria}>
          Đặt tiêu chí ưu tiên
        </Button>
      </div>
    );
  }

  if (!fresh) {
    return (
      <div className={`${styles.box} ${styles.row}`} role="status">
        <Icon name="info" size={24} color="var(--color-accent)" />
        <span className={styles.text}>Tiêu chí đã đổi, bấm Phân tích để cập nhật.</span>
        <Button variant="primary" onClick={onAnalyze}>
          Phân tích
        </Button>
      </div>
    );
  }

  const parts = [`ngân sách tối đa ${formatNumber(prefs.budget ?? 0)}đ`];
  for (const criterion of CRITERIA) {
    const level = prefs.importance[criterion.key];
    if (level !== "Vừa") parts.push(`${criterion.label.toLowerCase()} mức ${level.toLowerCase()}`);
  }
  parts.push(`điểm đến ${destinationName}`);

  return (
    <section className={styles.box} aria-labelledby="ai-heading">
      <h2 id="ai-heading" className={`text-h3 ${styles.heading}`}>
        <Icon name="auto_awesome" color="var(--color-accent)" />
        Kết quả phân tích AI
      </h2>
      <p className={`text-small muted ${styles.priority}`}>Ưu tiên: {parts.join(", ")}.</p>
      {top.length === 0 ? (
        <p className="text-small">Không có phòng nào khớp bộ lọc hiện tại.</p>
      ) : (
        <ol className={styles.list}>
          {top.map(({ room, evaluation }, index) => {
            const best = [...evaluation.criteria].sort((a, b) => b.score - a.score);
            return (
              <li key={room.id} className={styles.item}>
                <span className={styles.rank}>{index + 1}</span>
                <div className={styles.itemText}>
                  <div className={styles.name}>{room.name}</div>
                  <div className="text-small muted">
                    {best[0]?.reason}; {best[1]?.reason}
                  </div>
                </div>
                <div className={styles.score}>
                  <ScoreBadge score={evaluation.total} />
                  <span className={`text-small ${styles.label}`}>{evaluation.label}</span>
                </div>
                <LinkButton to={ROUTES.room(room.id)} variant="tertiary">
                  Xem chi tiết
                  <span className="sr-only"> {room.name}</span>
                </LinkButton>
              </li>
            );
          })}
        </ol>
      )}
      {nearCount > 0 && (
        <p className={`text-small ${styles.near}`}>
          Có {nearCount} phòng vượt ngân sách một chút nhưng gần hơn nhiều.{" "}
          <a
            href="#near-group"
            onClick={(event) => {
              event.preventDefault();
              const el = document.getElementById("near-group");
              if (el) {
                window.scrollTo({
                  top: el.getBoundingClientRect().top + window.scrollY - 80,
                  behavior: "smooth",
                });
              }
            }}
          >
            Xem gợi ý gần đúng
          </a>
        </p>
      )}
      <div className={styles.actions}>
        <Button
          variant="primary"
          iconLeft="compare_arrows"
          disabled={top.length < 2}
          onClick={onCompareTop}
        >
          So sánh {top.length} phòng này
        </Button>
        <Button variant="secondary" iconLeft="tune" onClick={onEditCriteria}>
          Chỉnh tiêu chí
        </Button>
      </div>
      <p className={`text-caption muted ${styles.disclaimer}`}>
        Phân tích do AI tạo, chỉ để tham khảo
      </p>
    </section>
  );
}
