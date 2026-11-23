import { useEffect } from "react";
import { Icon } from "./Icon";
import styles from "./Toast.module.css";

const TOAST_DURATION_MS = 4000;

interface ToastProps {
  message: string;
  onClose: () => void;
}

/** Bottom-center confirmation that hides itself after 4 seconds. */
export function Toast({ message, onClose }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onClose, TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  return (
    <div role="status" aria-live="polite" className={styles.toast}>
      <Icon name="check_circle" color="var(--color-primary)" />
      {message}
    </div>
  );
}
