import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { DestinationBar } from "@/components/destination/DestinationBar";
import { Chip } from "@/components/ui/Chip";
import { HOME_PLACES } from "@/data/places";
import { useChosenDestinations } from "@/hooks/useStores";
import { useToast } from "@/hooks/useToast";
import { addDestination, applyChange, DESTINATIONS_FULL_MESSAGE } from "@/lib/destinations";
import { rememberSearch } from "@/services/browserStores";
import { RecentHistory } from "./RecentHistory";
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
  const [destinations, setDestinations] = useChosenDestinations();
  const [active, setActive] = useState<ReadonlySet<string>>(new Set());

  const toggle = (key: string) =>
    setActive((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const { notify } = useToast();

  const submit = (text: string = query) => {
    const trimmed = text.trim();
    rememberSearch(trimmed);
    const params = new URLSearchParams();
    // The chosen destinations are shared through storage; an empty box stays empty.
    params.set("q", trimmed);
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
          <SearchBox variant="hero" value={query} onChange={setQuery} onSubmit={() => submit()} />
          <div className={styles.chips}>
            <DestinationBar
              destinations={destinations}
              options={HOME_PLACES}
              onChange={(change) => setDestinations(applyChange(destinations, change))}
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
          <RecentHistory
            onSearch={submit}
            onPlace={(place) => {
              const result = addDestination(destinations, place);
              if (result.ok) setDestinations(result.list);
              else if (result.reason === "full") notify(DESTINATIONS_FULL_MESSAGE);
              else notify("Địa điểm này đã có trong danh sách.");
            }}
          />
        </div>
      </div>
    </section>
  );
}
