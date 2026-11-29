import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { usePlaceHistory, useSearchHistory } from "@/hooks/useStores";
import { clearHistory } from "@/services/browserStores";
import type { Place } from "@/types/room";
import styles from "./RecentHistory.module.css";

interface RecentHistoryProps {
  onSearch: (text: string) => void;
  onPlace: (place: Place) => void;
}

/** The recent searches and places on the home page. Hidden while there are none. */
export function RecentHistory({ onSearch, onPlace }: RecentHistoryProps) {
  const searches = useSearchHistory();
  const places = usePlaceHistory();
  if (searches.length === 0 && places.length === 0) return null;

  return (
    <div className={styles.history}>
      {searches.length > 0 && (
        <div role="group" aria-label="Tìm gần đây" className={styles.row}>
          <span className="text-caption muted">Tìm gần đây</span>
          {searches.map((text) => (
            <Chip key={text} label={text} icon="history" onClick={() => onSearch(text)} />
          ))}
        </div>
      )}
      {places.length > 0 && (
        <div role="group" aria-label="Địa điểm gần đây" className={styles.row}>
          <span className="text-caption muted">Địa điểm gần đây</span>
          {places.map((place) => (
            <Chip key={place.n} label={place.n} icon="location_on" onClick={() => onPlace(place)} />
          ))}
        </div>
      )}
      <Button variant="secondary" iconLeft="delete" onClick={clearHistory}>
        Xóa lịch sử
      </Button>
    </div>
  );
}
