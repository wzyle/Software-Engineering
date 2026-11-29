import { Icon } from "@/components/ui/Icon";
import type { CompareResponse } from "@/services/searchApi";
import type { Room } from "@/types/room";
import styles from "./AiSummary.module.css";

export function AiSummary({
  rooms,
  summary,
}: {
  rooms: readonly Room[];
  summary: NonNullable<CompareResponse["summary"]>;
}) {
  const rows = [
    { label: "Phù hợp nhất", id: summary.bestOverall },
    { label: "Giá thấp nhất", id: summary.bestPrice },
    { label: "Di chuyển nhanh nhất", id: summary.bestCommute },
  ];
  return (
    <section className={styles.box}>
      <h2 className={`text-h3 ${styles.heading}`}>
        <Icon name="auto_awesome" color="var(--color-accent)" />
        Kết quả so sánh
      </h2>
      <ul className={styles.list}>
        {rows.map(({ label, id }) => {
          const room = rooms.find((item) => item.id === id);
          return room ? (
            <li key={label}>
              <b>{label}</b> · {room.name}
            </li>
          ) : null;
        })}
      </ul>
      {summary.explanation && (
        <>
          <p>{summary.explanation}</p>
          <p className="text-caption muted">Nhận xét do AI viết, chỉ để tham khảo</p>
        </>
      )}
    </section>
  );
}
