import type { CSSProperties } from "react";

interface IconProps {
  /** Material Symbols Outlined glyph name */
  name: string;
  size?: number;
  filled?: boolean;
  color?: string;
  className?: string;
  style?: CSSProperties;
}

/** Decorative icon. Pair icon-only buttons with an aria-label instead of relying on this. */
export function Icon({ name, size = 20, filled = false, color, className, style }: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined${className ? ` ${className}` : ""}`}
      style={{
        fontSize: size,
        width: size,
        height: size,
        color,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flex: "none",
        userSelect: "none",
        overflow: "hidden",
        fontVariationSettings: `"FILL" ${filled ? 1 : 0}, "wght" 300, "GRAD" 0, "opsz" ${size <= 20 ? 20 : 24}`,
        ...style,
      }}
    >
      {name}
    </span>
  );
}
