import { formatKm } from "@/lib/formatters";
import type { Commute } from "@/types/room";
import styles from "./CommuteBoxes.module.css";

interface CommuteBoxesProps {
  commute: Commute;
  /** Name of the metro station nearest the room, shown when there is no metro route. */
  fallbackStation?: string;
  columns?: 2 | 3;
  showWalk?: boolean;
}

/** Compact grid of travel times by motorbike, metro and bus (and optionally on foot). */
export function CommuteBoxes({
  commute,
  fallbackStation,
  columns = 3,
  showWalk = false,
}: CommuteBoxesProps) {
  return (
    <div
      className={styles.grid}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      <div>
        <b>Xe máy</b>
        <span>{commute.moto.min} phút</span>
        <small>{formatKm(commute.moto.km)}</small>
      </div>
      <div>
        <b>Metro</b>
        <span>{commute.metro ? `${commute.metro.min} phút` : "Không có"}</span>
        <small>
          {commute.metro ? `Ga ${commute.metro.station}` : (fallbackStation ?? "Không có ga gần")}
        </small>
      </div>
      <div>
        <b>Xe buýt</b>
        <span>{commute.bus.min} phút</span>
        <small>Tuyến {commute.bus.route}</small>
      </div>
      {showWalk && (
        <div>
          <b>Đi bộ</b>
          <span>{commute.walk.min} phút</span>
          <small>{formatKm(commute.moto.km)}</small>
        </div>
      )}
    </div>
  );
}
