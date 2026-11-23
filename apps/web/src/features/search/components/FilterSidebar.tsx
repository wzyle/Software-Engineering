import { Button } from "@/components/ui/Button";
import type { SearchFiltersApi } from "../hooks/useSearchFilters";
import { countFilters } from "../utils";
import { FilterSet } from "./FilterSet";
import styles from "./Filters.module.css";

interface FilterSidebarProps {
  api: SearchFiltersApi;
  hasDestination: boolean;
  onAnalyze: () => void;
}

export function FilterSidebar({ api, hasDestination, onAnalyze }: FilterSidebarProps) {
  const count = countFilters(api.filters);
  return (
    <aside className={`${styles.sidebar}`} aria-label="Bộ lọc">
      <div className={styles.sidebarHead}>
        <h2 className="text-h3">Bộ lọc</h2>
        {count > 0 && (
          <Button variant="tertiary" onClick={api.clear}>
            Xóa ({count})
          </Button>
        )}
      </div>
      <FilterSet api={api} hasDestination={hasDestination} onAnalyze={onAnalyze} />
    </aside>
  );
}
