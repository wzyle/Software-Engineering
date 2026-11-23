import type { ReactNode } from "react";
import styles from "./NearGroup.module.css";

interface NearGroupProps {
  children: ReactNode;
}

/** Section for rooms slightly over budget but much closer to the destination. */
export function NearGroup({ children }: NearGroupProps) {
  return (
    <section id="near-group" aria-labelledby="near-heading" className={styles.section}>
      <h2 id="near-heading" className="text-h3">
        Gợi ý gần đúng tiêu chí
      </h2>
      <p className={`text-small muted ${styles.sub}`}>
        Các phòng này vượt ngân sách một chút nhưng gần điểm đến hơn nhiều
      </p>
      <div className={styles.list}>{children}</div>
    </section>
  );
}
