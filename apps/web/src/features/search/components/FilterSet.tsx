import type { ReactNode } from "react";
import { Chip } from "@/components/ui/Chip";
import { ROOM_TYPE_LABELS } from "@/lib/roomDetails";
import { AMENITIES, AREA_OPTIONS, DISTRICTS, PRICE_OPTIONS } from "../constants";
import type { SearchFiltersApi } from "../hooks/useSearchFilters";
import { PrefsBlock } from "./PrefsBlock";
import styles from "./Filters.module.css";

const millions = (value: number) => String(value).replace(".", ",");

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
        {/* Bounds read from the sentence that no preset covers stay visible and removable. */}
        {filters.minPrice !== null && (
          <Chip
            label={`Từ ${millions(filters.minPrice)} triệu`}
            selected
            onRemove={api.clearMinPrice}
          />
        )}
        {filters.price !== null && !PRICE_OPTIONS.some((o) => o.value === filters.price) && (
          <Chip
            label={`Đến ${millions(filters.price)} triệu`}
            selected
            onRemove={() => api.setPrice(null)}
          />
        )}
        {PRICE_OPTIONS.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={filters.price === option.value}
            onClick={() => api.setPrice(filters.price === option.value ? null : option.value)}
          />
        ))}
      </FilterGroup>
      {filters.roomType !== null && (
        <FilterGroup title="Loại phòng">
          <Chip
            label={ROOM_TYPE_LABELS[filters.roomType] ?? filters.roomType}
            selected
            onRemove={api.clearRoomType}
          />
        </FilterGroup>
      )}
      <FilterGroup title="Khu vực">
        {[...DISTRICTS, ...filters.districts.filter((d) => !DISTRICTS.includes(d))].map(
          (district) => (
            <Chip
              key={district}
              label={district}
              selected={filters.districts.includes(district)}
              onClick={() => api.toggleDistrict(district)}
            />
          ),
        )}
      </FilterGroup>
      <FilterGroup title="Diện tích">
        {filters.area !== null && !AREA_OPTIONS.some((o) => o.value === filters.area) && (
          <Chip label={`Từ ${filters.area} m²`} selected onRemove={() => api.setArea(null)} />
        )}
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
