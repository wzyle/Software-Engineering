import { DestinationBar } from "@/components/destination/DestinationBar";
import { Icon } from "@/components/ui/Icon";
import { SEARCH_PLACES } from "@/data/places";
import { METRO_UNAVAILABLE } from "@/features/map/components/CommuteBoxes";
import { ESTIMATE_LABEL } from "@/features/map/mapLogic";
import type { DestinationChange, TripDestination } from "@/lib/destinations";
import { formatKm } from "@/lib/formatters";
import type { DestinationCommute } from "@/services/searchApi";
import styles from "./RoomDetails.module.css";

interface CommuteSectionProps {
  destinations: readonly TripDestination[];
  commutes: readonly DestinationCommute[];
  busy: boolean;
  onChange: (change: DestinationChange) => void;
}

/** Destinations (at most 3) and the travel times to each of them. */
export function CommuteSection({ destinations, commutes, busy, onChange }: CommuteSectionProps) {
  return (
    <div className={styles.stack}>
      <DestinationBar
        destinations={destinations}
        options={SEARCH_PLACES}
        disabled={busy}
        onChange={onChange}
      />
      {commutes.length === 0 && (
        <div className={styles.commuteEmpty}>
          <Icon name="pin_drop" size={24} color="var(--color-accent)" />
          <div className={styles.emptyText}>
            <div className={styles.bold}>Chưa đặt điểm đến</div>
            <div className="text-small muted">
              Chọn nơi đi học, đi làm để xem thời gian di chuyển.
            </div>
          </div>
        </div>
      )}
      {commutes.map(({ destination, commute }) => (
        <section key={destination.n} aria-label={`Di chuyển đến ${destination.n}`}>
          <div className={styles.destRow}>
            <span className={styles.destName}>
              <Icon name="school" color="var(--color-accent)" />
              Đến {destination.n}
            </span>
            <span className="text-small muted">Đường chim bay {formatKm(commute.km)}</span>
          </div>
          <div className={styles.commuteGrid}>
            <CommuteCell
              icon="two_wheeler"
              value={`${commute.moto.min} phút`}
              label={`Xe máy · ${formatKm(commute.moto.km)}`}
              estimated={commute.moto.estimated}
            />
            <CommuteCell
              icon="subway"
              value={commute.metro ? `${commute.metro.min} phút` : "Metro"}
              label={
                commute.metro ? `Metro · lên ở ga ${commute.metro.station}` : METRO_UNAVAILABLE
              }
              estimated={commute.metro !== null}
            />
            <CommuteCell
              icon="directions_bus"
              value={`${commute.bus.min} phút`}
              label={`Xe buýt · tuyến ${commute.bus.route}`}
              estimated
            />
            <CommuteCell
              icon="directions_walk"
              value={`${commute.walk.min} phút`}
              label="Đi bộ"
              estimated={commute.walk.estimated}
            />
          </div>
        </section>
      ))}
    </div>
  );
}

function CommuteCell({
  icon,
  value,
  label,
  estimated,
}: {
  icon: string;
  value: string;
  label: string;
  estimated: boolean;
}) {
  return (
    <div className={styles.commuteCell}>
      <Icon name={icon} size={24} color="var(--color-accent)" />
      <div>
        <div className={styles.commuteValue}>{value}</div>
        <div className="text-small muted">{label}</div>
        {estimated && <div className="text-caption muted">{ESTIMATE_LABEL}</div>}
      </div>
    </div>
  );
}
