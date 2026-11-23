import type { ReactNode } from "react";
import { Chip } from "@/components/ui/Chip";
import { AMENITIES, AREA_OPTIONS, DISTRICTS, PRICE_OPTIONS } from "../constants";
import type { SearchFiltersApi } from "../hooks/useSearchFilters";
import { PrefsBlock } from "./PrefsBlock";
import styles from "./Filters.module.css";

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.group}>
      <h3 className={`text-small ${styles.groupTitle}`}>{title}</h3>
      <div className={styles.chips}>{children}</div>
    </div>
  );
}

interface FilterSetProps {
  api: SearchFiltersApi;
  hasDestination: boolean;
  onAnalyze: () => void;
}

/** Priority criteria plus every filter group; shared by the sidebar and the mobile sheet. */
export function FilterSet({ api, hasDestination, onAnalyze }: FilterSetProps) {
  const { filters } = api;
  return (
    <>
      <PrefsBlock hasDestination={hasDestination} onAnalyze={onAnalyze} />
      <FilterGroup title="Giá">
        {PRICE_OPTIONS.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={filters.price === option.value}
            onClick={() => api.setPrice(filters.price === option.value ? null : option.value)}
          />
        ))}
      </FilterGroup>
      <FilterGroup title="Khu vực">
        {DISTRICTS.map((district) => (
          <Chip
            key={district}
            label={district}
            selected={filters.districts.includes(district)}
            onClick={() => api.toggleDistrict(district)}
          />
        ))}
      </FilterGroup>
      <FilterGroup title="Diện tích">
        {AREA_OPTIONS.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={filters.area === option.value}
            onClick={() => api.setArea(filters.area === option.value ? null : option.value)}
          />
        ))}
      </FilterGroup>
      <FilterGroup title="Tiện nghi">
        {AMENITIES.map((amenity) => (
          <Chip
            key={amenity}
            label={amenity}
            selected={filters.amenities.includes(amenity)}
            onClick={() => api.toggleAmenity(amenity)}
          />
        ))}
      </FilterGroup>
    </>
  );
}
