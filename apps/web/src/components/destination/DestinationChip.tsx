import { Chip } from "@/components/ui/Chip";
import { PopMenu, PopMenuItem } from "@/components/ui/PopMenu";
import { usePopover } from "@/hooks/usePopover";
import styles from "./DestinationChip.module.css";

interface DestinationChipProps {
  value: string | null;
  options: readonly string[];
  onSelect: (name: string) => void;
  onClear: () => void;
  onSearch?: () => void;
}

/** Chip that opens a short list of destinations; shows the chosen one as a removable tag. */
export function DestinationChip({
  value,
  options,
  onSelect,
  onClear,
  onSearch,
}: DestinationChipProps) {
  const { open, setOpen, ref } = usePopover<HTMLSpanElement>();
  return (
    <span ref={ref} className={styles.wrapper}>
      {value === null ? (
        <Chip label="Đặt nơi đi học/đi làm" icon="school" onClick={() => setOpen(!open)} />
      ) : (
        <Chip label={value} selected onClick={() => setOpen(!open)} onRemove={onClear} />
      )}
      {open && (
        <PopMenu role="menu">
          {onSearch && (
            <PopMenuItem
              role="menuitem"
              icon="search"
              onSelect={() => {
                onSearch();
                setOpen(false);
              }}
            >
              Tìm địa điểm khác
            </PopMenuItem>
          )}
          {options.map((name) => (
            <PopMenuItem
              key={name}
              role="menuitem"
              icon="location_on"
              onSelect={() => {
                onSelect(name);
                setOpen(false);
              }}
            >
              {name}
            </PopMenuItem>
          ))}
        </PopMenu>
      )}
    </span>
  );
}
