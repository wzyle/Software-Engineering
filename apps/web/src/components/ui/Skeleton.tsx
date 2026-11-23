import type { CSSProperties } from "react";
import styles from "./Skeleton.module.css";

interface SkeletonProps {
  variant?: "line" | "block";
  width?: number | string;
  height?: number | string;
  style?: CSSProperties;
}

/** Placeholder shimmer. Hidden from assistive tech; announce loading state around it. */
export function Skeleton({ variant = "line", width = "100%", height = 16, style }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`${styles.skeleton} ${variant === "block" ? styles.block : styles.line}`}
      style={{ width, height, ...style }}
    />
  );
}
