import { useState } from "react";
import { DestinationDialog } from "@/components/destination/DestinationDialog";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { estimateCommute } from "@/lib/commute";
import { formatKm, formatVnd } from "@/lib/formatters";
import { nearestStation } from "@/lib/geo";
import type { NearbyPlace, Place, Room } from "@/types/room";
import { useMapView } from "../hooks/useMapView";
import { CommuteBoxes } from "./CommuteBoxes";
import { MapDialogShell } from "./MapDialogShell";
import { SvgMap } from "./SvgMap";
import parts from "./MapDialogParts.module.css";

interface RoomMapDialogProps {
  room: Room;
  destination: Place | null;
  nearby: readonly NearbyPlace[];
  onClose: () => void;
  onSetDestination: (name: string) => void;
}

/** Map for a single room with travel times and nearby amenities. Mount to open. */
export function RoomMapDialog({
  room,
  destination,
  nearby,
  onClose,
  onSetDestination,
}: RoomMapDialogProps) {
  const view = useMapView();
  const [destDialog, setDestDialog] = useState(false);
  const commute = destination ? estimateCommute(room, destination) : null;
  const station = nearestStation(room);
  const sortedNearby = [...nearby].sort((a, b) => a.meters - b.meters);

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
            {commute ? (
              <CommuteBoxes
                commute={commute}
                columns={2}
                showWalk
                fallbackStation={`Ga gần nhất: ${station.station.n} (${formatKm(station.distance)})`}
              />
            ) : (
              <div className={`${parts.room} ${parts.plain}`}>
                <div className={parts.roomName}>Chưa đặt điểm đến</div>
                <div className="muted">Đặt điểm đến để xem khoảng cách và thời gian di chuyển.</div>
              </div>
            )}
            {commute && (
              <div className="text-small muted">
                Khoảng cách đường chim bay: <b className={parts.strong}>{formatKm(commute.km)}</b>
              </div>
            )}
            <div>
              <div className={`text-small ${parts.roomName}`} style={{ marginBottom: 6 }}>
                Xung quanh (trong 500 m)
              </div>
              <ul className={parts.nearby}>
                {sortedNearby.map((place) => (
                  <li key={place.label} className="text-small">
                    <Icon name={place.icon} color="var(--color-accent)" />
                    <span>{place.label}</span>
                    <b>{place.meters} m</b>
                  </li>
                ))}
              </ul>
            </div>
          </>
        }
        footer={
          <Button
            variant="secondary"
            iconLeft="add_location"
            fullWidth
            onClick={() => setDestDialog(true)}
          >
            {destination ? "Đặt điểm đến mới" : "Đặt điểm đến"}
          </Button>
        }
      />
      <DestinationDialog
        open={destDialog}
        title="Đặt điểm đến mới"
        label="Tên địa điểm hoặc địa chỉ"
        placeholder="Ví dụ: Tòa nhà Bitexco"
        onClose={() => setDestDialog(false)}
        onConfirm={(name) => {
          onSetDestination(name);
          setDestDialog(false);
        }}
      />
    </>
  );
}
