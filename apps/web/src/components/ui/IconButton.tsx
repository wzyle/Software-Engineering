import type { ButtonHTMLAttributes } from "react";
import { Icon } from "./Icon";
import styles from "./IconButton.module.css";

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  icon: string;
  /** Vietnamese accessible name; required because the button has no text. */
  label: string;
  variant?: "ghost" | "surface";
  /** Toggled-on state, renders a filled icon and aria-pressed. */
  active?: boolean;
  activeColor?: string;
  size?: number;
}

export function IconButton({
  icon,
  label,
  variant = "ghost",
  active,
  activeColor,
  size = 40,
  className,
  style,
  type = "button",
  ...rest
}: IconButtonProps) {
  const classes = [styles.button, variant === "surface" ? styles.surface : "", className ?? ""]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
      className={classes}
      style={{
        width: size,
        height: size,
        color: active ? (activeColor ?? "var(--color-accent)") : undefined,
        ...style,
      }}
      {...rest}
    >
      <Icon name={icon} size={24} filled={Boolean(active)} />
    </button>
  );
}
