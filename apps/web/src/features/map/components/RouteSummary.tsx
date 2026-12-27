import { Button } from "@/components/ui/Button";
import { formatKm } from "@/lib/formatters";
import { ESTIMATE_LABEL, ROUTE_MESSAGES, TRAVEL_MODES, type RouteState } from "../mapLogic";
import type { TravelMode } from "../mapLogic";
import styles from "./MapDialogParts.module.css";

interface RouteSummaryProps {
  title: string;
  mode: TravelMode;
  state: RouteState;
  onRetry: () => void;
}

/** Distance and time of the route drawn on the map. */
export function RouteSummary({ title, mode, state, onRetry }: RouteSummaryProps) {
  if (state.status === "idle") return null;
  const vehicle = TRAVEL_MODES.find((item) => item.mode === mode)?.label ?? "";
  return (
    <div className={`${styles.room} ${styles.routeInfo}`} data-test="route-summary" role="status">
      <div className={styles.roomName}>{title}</div>
      {state.status === "ready" && (
        <div>
          {vehicle}: <b>{state.route.minutes} phút</b> · {formatKm(state.route.distanceKm)}
          {state.route.source === "estimate" && (
            <small className={styles.estimate}> · {ESTIMATE_LABEL}</small>
          )}
        </div>
      )}
      {state.status === "ready" && state.route.legs && (
        <ol className={styles.legs}>
          {state.route.legs.map((leg, index) => (
            <li key={index}>
              {leg.type === "train"
                ? `Tàu ${leg.from.name} → ${leg.to.name} (gồm chờ tàu)`
                : leg.to.name
                  ? `Đi bộ đến ${leg.to.name}`
                  : `Đi bộ từ ${leg.from.name} đến điểm đến`}
              : <b>{leg.minutes} phút</b>
            </li>
          ))}
        </ol>
      )}
      {state.status === "loading" && <div className="muted">{ROUTE_MESSAGES.loading}</div>}
      {state.status === "error" && (
        <>
          <div className="muted">{ROUTE_MESSAGES.error}</div>
          <Button variant="secondary" onClick={onRetry}>
            Thử lại
          </Button>
        </>
      )}
    </div>
  );
}
