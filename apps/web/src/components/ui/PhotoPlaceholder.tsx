import type { CSSProperties } from "react";
import { Icon } from "./Icon";
import styles from "./PhotoPlaceholder.module.css";

interface PhotoPlaceholderProps {
  label?: string;
  iconSize?: number;
  className?: string;
  style?: CSSProperties;
}

/** Striped stand-in used until rooms have real photos. */
export function PhotoPlaceholder({
  label,
  iconSize = 24,
  className,
  style,
}: PhotoPlaceholderProps) {
  return (
    <div className={`${styles.placeholder} ${className ?? ""}`} style={style}>
      <Icon name="photo_camera" size={iconSize} />
      {label && <span className="text-caption">{label}</span>}
    </div>
  );
}
