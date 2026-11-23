import { useId } from "react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import type { SearchFiltersApi } from "../hooks/useSearchFilters";
import { FilterSet } from "./FilterSet";
import styles from "./Filters.module.css";

interface FilterSheetProps {
  api: SearchFiltersApi;
  hasDestination: boolean;
  resultCount: number;
  onAnalyze: () => void;
  onClose: () => void;
}

/** Bottom sheet with all filters, used on small screens and when jumping to "#prefs". */
export function FilterSheet({
  api,
  hasDestination,
  resultCount,
  onAnalyze,
  onClose,
}: FilterSheetProps) {
  const titleId = useId();
  useEscapeKey(true, onClose);
  return (
    <div
      role="presentation"
      className={styles.overlay}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={styles.sheetHead}>
          <h2 id={titleId} className="text-h3">
            Bộ lọc
          </h2>
          <IconButton icon="close" label="Đóng bộ lọc" onClick={onClose} />
        </div>
        <div className={styles.sheetBody}>
          <FilterSet api={api} hasDestination={hasDestination} onAnalyze={onAnalyze} />
        </div>
        <div className={styles.sheetFoot}>
          <Button variant="tertiary" onClick={api.clear}>
            Xóa bộ lọc
          </Button>
          <Button variant="primary" onClick={onClose}>
            Xem {resultCount} phòng
          </Button>
        </div>
      </div>
    </div>
  );
}
