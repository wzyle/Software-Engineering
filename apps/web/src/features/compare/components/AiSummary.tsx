import { Icon } from "@/components/ui/Icon";
import type { Evaluation } from "@/types/preferences";
import type { Room } from "@/types/room";
import styles from "./AiSummary.module.css";

interface AiSummaryProps {
  rooms: readonly Room[];
  evaluations: readonly Evaluation[];
}

/** Names the best-matching room and how each other room differs from it. */
export function AiSummary({ rooms, evaluations }: AiSummaryProps) {
  let bestIndex = 0;
  evaluations.forEach((evaluation, index) => {
    if (evaluation.total > (evaluations[bestIndex]?.total ?? -1)) bestIndex = index;
  });
  const best = rooms[bestIndex];
  const bestEval = evaluations[bestIndex];
  if (!best || !bestEval) return null;

  const strengths = [...bestEval.criteria].sort((a, b) => b.score - a.score).slice(0, 2);

  return (
    <section className={styles.box}>
      <h2 className={`text-h3 ${styles.heading}`}>
        <Icon name="auto_awesome" color="var(--color-accent)" />
        Gợi ý của AI
      </h2>
      <p>
        Phòng phù hợp nhất với ưu tiên của bạn là <b>{best.name}</b> ({bestEval.total}/100,{" "}
        {bestEval.label.toLowerCase()}): {strengths.map((c) => c.reason).join("; ")}.
      </p>
      <ul className={styles.list}>
        {rooms.map((room, index) => {
          if (index === bestIndex) return null;
          const evaluation = evaluations[index];
          if (!evaluation) return null;
          const diffs = bestEval.criteria.map((criterion, k) => ({
            label: criterion.label.toLowerCase(),
            diff: (evaluation.criteria[k]?.score ?? 0) - criterion.score,
          }));
          const better = diffs.filter((d) => d.diff > 0).sort((a, b) => b.diff - a.diff)[0];
          const worse = diffs.filter((d) => d.diff < 0).sort((a, b) => a.diff - b.diff)[0];
          return (
            <li key={room.id} className="text-small">
              <b>{room.name}</b>: {better ? `tốt hơn về ${better.label}` : ""}
              {better && worse ? ", nhưng " : ""}
              {worse ? `kém hơn về ${worse.label}` : ""}
              {!better && !worse ? "tương đương" : ""}.
            </li>
          );
        })}
      </ul>
      <p className="text-caption muted">Phân tích do AI tạo, chỉ để tham khảo</p>
    </section>
  );
}
