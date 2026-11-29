import { useState } from "react";
import { DestinationDialog } from "@/components/destination/DestinationDialog";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { formatMillion } from "@/lib/formatters";
import type { TripDestination } from "@/lib/destinations";
import type { DestinationCommute } from "@/services/searchApi";
import type { Place, Room } from "@/types/room";
import { useMapView } from "../hooks/useMapView";
import { useRoomRoute } from "../hooks/useRoomRoute";
import {
  effectiveMode,
  modesFor,
  primaryDestination,
  routeView,
  type TravelMode,
} from "../mapLogic";
import { CommuteBoxes } from "./CommuteBoxes";
import { LeafletMap } from "./LeafletMap";
import { MapDialogShell } from "./MapDialogShell";
import { RouteModeSwitch } from "./RouteModeSwitch";
import { RouteSummary } from "./RouteSummary";
import dialogStyles from "./MapDialogParts.module.css";

interface CompareMapDialogProps {
  rooms: readonly Room[];
  destinations: readonly TripDestination[];
  focusId: string | null;
  commutes: ReadonlyMap<string, readonly DestinationCommute[]>;
  onClose: () => void;
  onAddDestination: (place: Place) => void;
}

/** Map of every compared room with per-room travel times and a route preview. Mount to open. */
export function CompareMapDialog({
  rooms,
  destinations,
  focusId,
  commutes,
  onClose,
  onAddDestination,
}: CompareMapDialogProps) {
  // The route goes to one destination: the one with the highest priority.
  const destination = primaryDestination(destinations);
  const view = useMapView();
  const firstId = rooms[0]?.id ?? "";
  const [selectedId, setSelectedId] = useState(
    focusId !== null && rooms.some((r) => r.id === focusId) ? focusId : firstId,
  );
  const [showRoute, setShowRoute] = useState(false);
  const [mode, setMode] = useState<TravelMode>("motorbike");
  const [destDialog, setDestDialog] = useState(false);

  const selected = rooms.find((r) => r.id === selectedId) ?? rooms[0];
  const offered = modesFor(
    commutes.get(selected?.id ?? "")?.find((c) => c.destination.n === destination?.n)?.commute,
  );
  const shownMode = effectiveMode(mode, offered);
  const { state, retry } = useRoomRoute(
    showRoute && selected && destination
      ? { roomId: selected.id, to: destination, mode: shownMode }
      : null,
  );

  return (
    <>
      <MapDialogShell
        title="Bản đồ so sánh"
        destination={destination}
        view={view}
        closeOnEscape={!destDialog}
        onClose={onClose}
        map={
          <LeafletMap
            rooms={rooms}
            destinations={destinations}
            selectedId={selectedId}
            route={routeView(state)}
            interactive
            refit={view.refit}
            onReady={view.attach}
            onSelect={setSelectedId}
          />
        }
        legend={
          <>
            <span>
              <i className={`${dialogStyles.dot} ${dialogStyles.dotSelected}`} />
              Phòng đang chọn
            </span>
            <span>
              <i className={dialogStyles.dot} />
              Phòng khác
            </span>
            <span>
              <Icon name="flag" size={16} />
              Điểm đến
            </span>
            <span>
              <i className={dialogStyles.metroKey} />
              Metro số 1
            </span>
          </>
        }
        list={rooms.map((room, index) => {
          const entries = commutes.get(room.id) ?? [];
          return (
            <button
              key={room.id}
              type="button"
              className={dialogStyles.room}
              aria-pressed={room.id === selectedId}
              onClick={() => setSelectedId(room.id)}
            >
              <div className={dialogStyles.roomHead}>
                <span className={dialogStyles.num}>{index + 1}</span>
                <div className={dialogStyles.roomText}>
                  <div className={dialogStyles.roomName}>{room.name}</div>
                  <div className="muted">{room.addr}</div>
                </div>
                <span className={dialogStyles.price}>{formatMillion(room.price)}</span>
              </div>
              {entries.length === 0 && (
                <div className="muted">Đặt điểm đến để xem thời gian di chuyển.</div>
              )}
              {entries.map(({ destination: target, commute }) => (
                <div key={target.n}>
                  <div className="muted">Đến {target.n}</div>
                  <CommuteBoxes commute={commute} />
                </div>
              ))}
            </button>
          );
        })}
        footer={
          <>
            {showRoute && selected && destination && (
              <>
                <RouteModeSwitch mode={shownMode} offered={offered} onChange={setMode} />
                <RouteSummary
                  title={`${selected.name} → ${destination.n}`}
                  mode={shownMode}
                  state={state}
                  onRetry={retry}
                />
              </>
            )}
            <Button
              variant="primary"
              iconLeft="directions"
              fullWidth
              disabled={!selected || !destination}
              aria-pressed={showRoute}
              className={dialogStyles.routeButton}
              onClick={() => setShowRoute(!showRoute)}
            >
              Chỉ đường từ phòng đang chọn tới điểm đến
            </Button>
            <Button
              variant="secondary"
              iconLeft="add_location"
              fullWidth
              onClick={() => setDestDialog(true)}
            >
              Thêm điểm đến
            </Button>
          </>
        }
      />
      <DestinationDialog
        open={destDialog}
        title="Thêm điểm đến"
        label="Tên địa điểm hoặc địa chỉ"
        placeholder="Ví dụ: Tòa nhà Bitexco"
        onClose={() => setDestDialog(false)}
        onConfirm={(place) => {
          onAddDestination(place);
          setDestDialog(false);
        }}
      />
    </>
  );
}
