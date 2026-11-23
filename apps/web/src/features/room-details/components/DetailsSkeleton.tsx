import { Skeleton } from "@/components/ui/Skeleton";
import styles from "./RoomDetails.module.css";

/** Loading placeholder shaped like the details page. */
export function DetailsSkeleton() {
  return (
    <div className={styles.skeleton} role="status" aria-label="Đang tải thông tin phòng">
      <Skeleton variant="block" height={408} />
      <div className={styles.skeletonCols}>
        <div className={styles.stack}>
          <Skeleton width="30%" height={20} />
          <Skeleton width="70%" height={32} />
          <Skeleton width="50%" height={16} />
          <Skeleton width="35%" height={36} />
          <Skeleton variant="block" height={160} />
          <Skeleton variant="block" height={160} />
        </div>
        <Skeleton variant="block" height={420} />
      </div>
    </div>
  );
}
