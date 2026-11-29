import { formatKm } from "@/lib/formatters";
import type { Commute } from "@/types/room";
import { ESTIMATE_LABEL, estimateLabel } from "../mapLogic";
import styles from "./CommuteBoxes.module.css";

interface CommuteBoxesProps {
  commute: Commute;
  columns?: 2 | 3;
  showWalk?: boolean;
}

export const METRO_UNAVAILABLE = "Chưa có phương án Metro cho chặng này";

/** Compact grid of travel times by motorbike, metro and bus (and optionally on foot). */
export function CommuteBoxes({ commute, columns = 3, showWalk = false }: CommuteBoxesProps) {
  return (
    <div
      className={styles.grid}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      <div>
        <b>Xe máy</b>
        <span>{commute.moto.min} phút</span>
        <small>{formatKm(commute.moto.km)}</small>
        {commute.moto.estimated && <small>{ESTIMATE_LABEL}</small>}
      </div>
      <div>
        <b>Metro</b>
        {commute.metro ? (
          <>
            <span>{commute.metro.min} phút</span>
            <small>Ga {commute.metro.station}</small>
            <small>{ESTIMATE_LABEL}</small>
          </>
        ) : (
          <small className={styles.metroUnavailable}>{METRO_UNAVAILABLE}</small>
        )}
      </div>
      <div>
        <b>Xe buýt</b>
        <span>{commute.bus.min} phút</span>
        <small>Tuyến {commute.bus.route}</small>
        <small>{ESTIMATE_LABEL}</small>
      </div>
      {showWalk && (
        <div>
          <b>Đi bộ</b>
          <span>{commute.walk.min} phút</span>
          <small>{estimateLabel(commute.walk.estimated)}</small>
        </div>
      )}
    </div>
  );
}
