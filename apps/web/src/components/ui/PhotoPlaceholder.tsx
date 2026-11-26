import { useState } from "react";
import { Icon } from "./Icon";
import styles from "./PhotoPlaceholder.module.css";

interface PhotoPlaceholderProps {
  src?: string;
  label?: string;
  iconSize?: number;
  className?: string;
}

/** Room image with a striped fallback when the asset is unavailable. */
export function PhotoPlaceholder({ src, label, iconSize = 24, className }: PhotoPlaceholderProps) {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (src && src !== failedSrc) {
    return (
      <div className={`${styles.photo} ${className ?? ""}`}>
        <img src={src} alt={label ?? ""} loading="lazy" onError={() => setFailedSrc(src)} />
      </div>
    );
  }
  return (
    <div className={`${styles.placeholder} ${className ?? ""}`}>
      <Icon name="photo_camera" size={iconSize} />
      {label && <span className="text-caption">{label}</span>}
    </div>
  );
}
