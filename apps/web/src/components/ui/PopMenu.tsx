import type { ReactNode } from "react";
import { Icon } from "./Icon";
import styles from "./PopMenu.module.css";

interface PopMenuProps {
  role: "menu" | "listbox";
  align?: "left" | "right";
  minWidth?: number;
  children: ReactNode;
}

/** Floating panel for dropdown options. Position it inside a `position: relative` wrapper. */
export function PopMenu({ role, align = "left", minWidth = 280, children }: PopMenuProps) {
  return (
    <div
      role={role}
      className={`${styles.pop} ${align === "right" ? styles.right : ""}`}
      style={{ minWidth }}
    >
      {children}
    </div>
  );
}

interface PopMenuItemProps {
  role: "menuitem" | "option";
  icon?: string;
  selected?: boolean;
  onSelect: () => void;
  children: ReactNode;
}

export function PopMenuItem({ role, icon, selected, onSelect, children }: PopMenuItemProps) {
  return (
    <button
      type="button"
      role={role}
      aria-selected={role === "option" ? Boolean(selected) : undefined}
      className={styles.item}
      onClick={onSelect}
    >
      {role === "option" ? (
        <span className={styles.check}>
          {selected && <Icon name="check" color="var(--color-accent)" />}
        </span>
      ) : (
        icon && <Icon name={icon} color="var(--color-accent)" />
      )}
      {children}
    </button>
  );
}
