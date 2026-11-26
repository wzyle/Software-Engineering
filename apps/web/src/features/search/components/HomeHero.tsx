import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { DestinationChip } from "@/components/destination/DestinationChip";
import { Chip } from "@/components/ui/Chip";
import { HOME_PLACE_NAMES } from "@/data/places";
import { useDestination } from "@/hooks/useStores";
import { SearchBox } from "./SearchBox";
import styles from "./HomeHero.module.css";

const QUICK_FILTERS = [
  { key: "price", label: "Giá", icon: "payments" },
  { key: "area", label: "Khu vực", icon: "location_on" },
  { key: "size", label: "Diện tích", icon: "square_foot" },
  { key: "amen", label: "Tiện nghi", icon: "ac_unit" },
] as const;

export function HomeHero() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [destination, setDestination] = useDestination();
  const [active, setActive] = useState<ReadonlySet<string>>(new Set());

  const toggle = (key: string) =>
    setActive((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const submit = () => {
    const trimmed = query.trim();
    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (destination) params.set("destination", destination);
    navigate(`${ROUTES.search}${params.size ? `?${params}` : ""}${active.size ? "#prefs" : ""}`);
  };

  return (
    <section className={styles.band}>
      <div className={`wrap ${styles.inner}`}>
        <div className={styles.heading}>
          <h1 className={styles.title}>Tìm phòng trọ hợp với bạn</h1>
          <p className={`muted ${styles.sub}`}>
            Mô tả phòng bạn muốn bằng lời của bạn. Homie sẽ tìm và chấm điểm từng phòng ở TP.HCM.
          </p>
        </div>
        <div className={styles.search}>
          <SearchBox variant="hero" value={query} onChange={setQuery} onSubmit={submit} />
          <div className={styles.chips}>
            <DestinationChip
              value={destination}
              options={HOME_PLACE_NAMES}
              onSelect={setDestination}
              onClear={() => setDestination(null)}
            />
            <span aria-hidden="true" className={styles.divider} />
            {QUICK_FILTERS.map((filter) => (
              <Chip
                key={filter.key}
                label={filter.label}
                icon={filter.icon}
                selected={active.has(filter.key)}
                onClick={() => toggle(filter.key)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
