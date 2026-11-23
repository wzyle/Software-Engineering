import { Skeleton } from "@/components/ui/Skeleton";
import styles from "./RoomCard.module.css";

/** Loading placeholder with the same proportions as RoomCard. */
export function RoomCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden="true">
      <Skeleton
        variant="block"
        width="100%"
        height="auto"
        style={{ aspectRatio: "4 / 3", borderRadius: 0 }}
      />
      <div className={styles.body} style={{ gap: 10 }}>
        <div className={styles.top}>
          <Skeleton width="45%" height={22} />
          <Skeleton width={60} height={22} style={{ borderRadius: 999 }} />
        </div>
        <Skeleton width="70%" height={16} />
        <Skeleton width="55%" height={14} />
        <Skeleton width="85%" height={14} />
      </div>
    </div>
  );
}
