import { useState } from "react";
import { DestinationDialog } from "@/components/destination/DestinationDialog";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { formatKm, formatVnd } from "@/lib/formatters";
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
import parts from "./MapDialogParts.module.css";

interface RoomMapDialogProps {
  room: Room;
  commutes: readonly DestinationCommute[];
  onClose: () => void;
  onAddDestination: (place: Place) => void;
}

/** Map for a single room: every destination, and the route to the chosen one. Mount to open. */
export function RoomMapDialog({ room, commutes, onClose, onAddDestination }: RoomMapDialogProps) {
  const view = useMapView();
  const [destDialog, setDestDialog] = useState(false);
  const [mode, setMode] = useState<TravelMode>("motorbike");
  const [chosen, setChosen] = useState<string | null>(null);
  const destinations = commutes.map((entry) => entry.destination);
  // The highest priority first, until the user picks another one.
  const destination =
    destinations.find((item) => item.n === chosen) ?? primaryDestination(destinations);
  const offered = modesFor(commutes.find((c) => c.destination.n === destination?.n)?.commute);
  const shownMode = effectiveMode(mode, offered);
  const { state, retry } = useRoomRoute(
    destination ? { roomId: room.id, to: destination, mode: shownMode } : null,
  );

  return (
    <>
      <MapDialogShell
        title="Bản đồ phòng"
        destination={destination}
        view={view}
        closeOnEscape={!destDialog}
        onClose={onClose}
        map={
          <LeafletMap
            rooms={[room]}
            destinations={destinations}
            selectedId={room.id}
            route={routeView(state)}
            interactive
            refit={view.refit}
            onReady={view.attach}
          />
        }
        legend={
          <>
            <span>
              <i className={`${parts.dot} ${parts.dotSelected}`} />
              Phòng này
            </span>
            <span>
              <Icon name="flag" size={16} />
              Điểm đến
            </span>
            <span>
              <i className={parts.metroKey} />
              Metro số 1
            </span>
          </>
        }
        list={
          <>
            <div className={parts.roomCard}>
              <div className={parts.roomName}>{room.name}</div>
              <div className="text-small muted">{room.addr}</div>
              <div>
                <span style={{ font: "var(--type-price)", color: "var(--text-price)" }}>
                  {formatVnd(room.price)}
                </span>
                <span className="text-small muted">/tháng</span>
              </div>
            </div>
            {destination && (
              <>
                <RouteModeSwitch mode={shownMode} offered={offered} onChange={setMode} />
                <RouteSummary
                  title={`Tuyến đến ${destination.n}`}
                  mode={shownMode}
                  state={state}
                  onRetry={retry}
                />
              </>
            )}
            {commutes.length === 0 && (
              <div className={`${parts.room} ${parts.plain}`}>
                <div className={parts.roomName}>Chưa đặt điểm đến</div>
                <div className="muted">Đặt điểm đến để xem khoảng cách và thời gian di chuyển.</div>
              </div>
            )}
            {commutes.map(({ destination: target, commute }) => (
              <div key={target.n}>
                <div className={`text-small ${parts.roomName}`}>Đến {target.n}</div>
                <CommuteBoxes commute={commute} columns={2} showWalk />
                <div className="text-small muted">
                  Khoảng cách đường chim bay: <b className={parts.strong}>{formatKm(commute.km)}</b>
                </div>
                {commutes.length > 1 && (
                  <Button
                    variant="secondary"
                    iconLeft="directions"
                    aria-pressed={target.n === destination?.n}
                    onClick={() => setChosen(target.n)}
                  >
                    Xem tuyến đến {target.n}
                  </Button>
                )}
              </div>
            ))}
          </>
        }
        footer={
          <Button
            variant="secondary"
            iconLeft="add_location"
            fullWidth
            onClick={() => setDestDialog(true)}
          >
            {destination ? "Thêm điểm đến" : "Đặt điểm đến"}
          </Button>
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
