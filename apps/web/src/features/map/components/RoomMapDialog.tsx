import { useState } from "react";
import { DestinationDialog } from "@/components/destination/DestinationDialog";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { formatKm, formatVnd } from "@/lib/formatters";
import type { DestinationCommute } from "@/services/searchApi";
import type { Place, Room } from "@/types/room";
import { useMapView } from "../hooks/useMapView";
import { CommuteBoxes } from "./CommuteBoxes";
import { MapDialogShell } from "./MapDialogShell";
import { SvgMap } from "./SvgMap";
import parts from "./MapDialogParts.module.css";

interface RoomMapDialogProps {
  room: Room;
  commutes: readonly DestinationCommute[];
  onClose: () => void;
  onAddDestination: (place: Place) => void;
}

/** Map for a single room with travel times to every destination. Mount to open. */
export function RoomMapDialog({ room, commutes, onClose, onAddDestination }: RoomMapDialogProps) {
  const view = useMapView();
  const [destDialog, setDestDialog] = useState(false);
  // The map draws one destination: the one with the highest priority.
  const destination =
    [...commutes].sort((a, b) => b.destination.priority - a.destination.priority)[0]?.destination ??
    null;

  return (
    <>
      <MapDialogShell
        title="Bản đồ phòng"
        destination={destination}
        view={view}
        closeOnEscape={!destDialog}
        onClose={onClose}
        map={
          <SvgMap
            rooms={[room]}
            destination={destination}
            selectedId={room.id}
            showRoute={false}
            view={view}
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
