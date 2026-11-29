import { useState } from "react";
import { DestinationDialog } from "@/components/destination/DestinationDialog";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { formatKm, formatMillion } from "@/lib/formatters";
import type { TripDestination } from "@/lib/destinations";
import type { DestinationCommute } from "@/services/searchApi";
import type { Place, Room } from "@/types/room";
import { useMapView } from "../hooks/useMapView";
import { CommuteBoxes } from "./CommuteBoxes";
import { MapDialogShell } from "./MapDialogShell";
import { SvgMap } from "./SvgMap";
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
  // The map draws one destination: the one with the highest priority.
  const destination = [...destinations].sort((a, b) => b.priority - a.priority)[0] ?? null;
  const view = useMapView();
  const firstId = rooms[0]?.id ?? "";
  const [selectedId, setSelectedId] = useState(
    focusId !== null && rooms.some((r) => r.id === focusId) ? focusId : firstId,
  );
  const [showRoute, setShowRoute] = useState(false);
  const [destDialog, setDestDialog] = useState(false);

  const selected = rooms.find((r) => r.id === selectedId) ?? rooms[0];
  const routeCommute = selected
    ? (commutes.get(selected.id)?.find((c) => c.destination.n === destination?.n)?.commute ?? null)
    : null;

  return (
    <>
      <MapDialogShell
        title="Bản đồ so sánh"
        destination={destination}
        view={view}
        closeOnEscape={!destDialog}
        onClose={onClose}
        map={
          <SvgMap
            rooms={rooms}
            destination={destination}
            selectedId={selectedId}
            showRoute={showRoute}
            view={view}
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
            {showRoute && routeCommute && selected && destination && (
              <div className={`${dialogStyles.room} ${dialogStyles.routeInfo}`} role="status">
                <div className={dialogStyles.roomName}>
                  {selected.name} → {destination.n}
                </div>
                <div className="muted">
                  Khoảng cách đường chim bay:{" "}
                  <b className={dialogStyles.strong}>{formatKm(routeCommute.km)}</b>
                </div>
                <CommuteBoxes commute={routeCommute} />
              </div>
            )}
            <Button
              variant="primary"
              iconLeft="directions"
              fullWidth
              disabled={!routeCommute}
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
