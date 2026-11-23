import { useId, type InputHTMLAttributes } from "react";
import { Icon } from "./Icon";
import styles from "./Input.module.css";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helper?: string;
  error?: string;
  iconLeft?: string;
}

export function Input({
  label,
  helper,
  error,
  iconLeft,
  id,
  required,
  className,
  ...rest
}: InputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const messageId = `${fieldId}-msg`;
  const hasMessage = Boolean(error || helper);
  return (
    <div className={`${styles.field} ${className ?? ""}`}>
      <label htmlFor={fieldId} className={styles.label}>
        {label}
        {required && <span className={styles.required}> *</span>}
      </label>
      <div className={styles.control}>
        {iconLeft && (
          <Icon name={iconLeft} color="var(--color-text-muted)" className={styles.icon} />
        )}
        <input
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={hasMessage ? messageId : undefined}
          className={`${styles.input} ${iconLeft ? styles.withIcon : ""} ${error ? styles.invalid : ""}`}
          {...rest}
        />
      </div>
      {error ? (
        <div id={messageId} className={styles.error}>
          <Icon name="error" />
          {error}
        </div>
      ) : helper ? (
        <div id={messageId} className={styles.helper}>
          {helper}
        </div>
      ) : null}
    </div>
  );
}
