import { Icon } from "@/components/ui/Icon";
import { PopMenu, PopMenuItem } from "@/components/ui/PopMenu";
import { usePopover } from "@/hooks/usePopover";
import type { SortKey } from "@/types/search";
import { SORT_OPTIONS } from "../constants";
import styles from "./SortMenu.module.css";

interface SortMenuProps {
  value: SortKey;
  onChange: (key: SortKey) => void;
}

export function SortMenu({ value, onChange }: SortMenuProps) {
  const { open, setOpen, ref } = usePopover<HTMLSpanElement>();
  const current = SORT_OPTIONS.find((option) => option.key === value) ?? SORT_OPTIONS[0];
  return (
    <span ref={ref} className={styles.wrapper}>
      <button
        type="button"
        className={styles.button}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="swap_vert" color="var(--color-text-muted)" />
        <span className="muted">Sắp xếp:</span> {current?.label}
        <Icon name={open ? "expand_less" : "expand_more"} />
      </button>
      {open && (
        <PopMenu role="listbox" align="right" minWidth={220}>
          {SORT_OPTIONS.map((option) => (
            <PopMenuItem
              key={option.key}
              role="option"
              selected={option.key === value}
              onSelect={() => {
                onChange(option.key);
                setOpen(false);
              }}
            >
              {option.label}
            </PopMenuItem>
          ))}
        </PopMenu>
      )}
    </span>
  );
}
