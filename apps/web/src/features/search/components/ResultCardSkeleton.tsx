import { Skeleton } from "@/components/ui/Skeleton";
import styles from "./ResultCard.module.css";

export function ResultCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden="true">
      <Skeleton variant="block" height="100%" style={{ minHeight: 180, borderRadius: 0 }} />
      <div className={styles.body} style={{ gap: 12 }}>
        <div className={styles.top}>
          <Skeleton width={140} height={24} />
          <Skeleton width={64} height={24} />
        </div>
        <Skeleton width="45%" />
        <Skeleton width="60%" />
        <Skeleton width="80%" />
      </div>
    </div>
  );
}
