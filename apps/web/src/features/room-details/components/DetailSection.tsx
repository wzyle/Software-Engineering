import type { ReactNode } from "react";
import styles from "./RoomDetails.module.css";

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={`text-h2 ${styles.sectionTitle}`}>{title}</h2>
      {children}
    </section>
  );
}
