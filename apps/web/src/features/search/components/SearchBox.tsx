import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { QUERY_PLACEHOLDER } from "../constants";
import styles from "./SearchBox.module.css";

interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  /** "hero" is the large home-page box with the primary button. */
  variant?: "hero" | "compact";
}

/** Natural-language search field with a submit button. */
export function SearchBox({ value, onChange, onSubmit, variant = "compact" }: SearchBoxProps) {
  const hero = variant === "hero";
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form
      className={`${styles.box} ${hero ? styles.hero : styles.compact}`}
      onSubmit={handleSubmit}
    >
      <div className={styles.field}>
        <Icon name="search" size={24} color="var(--color-accent)" className={styles.icon} />
        <textarea
          aria-label="Mô tả phòng bạn muốn tìm"
          rows={1}
          value={value}
          placeholder={`Ví dụ: ${QUERY_PLACEHOLDER}`}
          className={styles.textarea}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSubmit();
            }
          }}
        />
      </div>
      <Button variant={hero ? "primary" : "secondary"} type="submit">
        Tìm phòng
      </Button>
    </form>
  );
}
