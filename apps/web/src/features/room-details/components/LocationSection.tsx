import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { MiniMap } from "@/features/map/components/MiniMap";
import type { Place, Room, RoomDetails } from "@/types/room";
import styles from "./RoomDetails.module.css";

interface LocationSectionProps {
  room: Room;
  details: RoomDetails;
  destination: Place | null;
  onOpenMap: () => void;
  onCopyAddress: () => void;
}

const coordinate = (value: number, suffix: string) =>
  `${value.toFixed(4).replace(".", ",")}° ${suffix}`;

export function LocationSection({
  room,
  details,
  destination,
  onOpenMap,
  onCopyAddress,
}: LocationSectionProps) {
  return (
    <>
      <div className={styles.stack}>
        <MiniMap room={room} destination={destination} onOpen={onOpenMap} />
        <div className={styles.addressBlock}>
          <div className={`text-small ${styles.address}`}>
            <Icon name="location_on" color="var(--color-accent)" />
            {details.address}
          </div>
          <div className={`text-caption muted ${styles.coords}`}>
            Tọa độ: {coordinate(room.lat, "B")}, {coordinate(room.lng, "Đ")}
          </div>
        </div>
        <div className={styles.buttons}>
          <Button variant="secondary" iconLeft="content_copy" onClick={onCopyAddress}>
            Sao chép địa chỉ
          </Button>
          <Button variant="secondary" iconLeft="map" onClick={onOpenMap}>
            Xem bản đồ lớn
          </Button>
        </div>
      </div>
      <div className={styles.nearby}>
        <h3 className="text-h3">Xung quanh (trong 500 m)</h3>
        <ul className={styles.amenities}>
          {details.nearby.map((place) => (
            <li key={place.label}>
              <Icon name={place.icon} color="var(--color-accent)" />
              <span className={styles.grow}>{place.label}</span>
              <b>{place.meters} m</b>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
