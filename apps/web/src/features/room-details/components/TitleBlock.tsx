import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { formatVnd } from "@/lib/formatters";
import type { Room, RoomDetails } from "@/types/room";
import styles from "./RoomDetails.module.css";

interface TitleBlockProps {
  room: Room;
  details: RoomDetails;
  onShare: () => void;
}

export function TitleBlock({ room, details, onShare }: TitleBlockProps) {
  return (
    <div className={styles.title}>
      <div className={styles.metaRow}>
        <span className={styles.tag}>Phòng trọ</span>
        <span className="text-caption muted">Mã tin: {details.code}</span>
        <span className="text-caption muted">
          Cập nhật {details.updatedDate} lúc {details.updatedTime}
        </span>
      </div>
      <div className={styles.titleRow}>
        <h1 className={styles.h1}>{room.name}</h1>
        <IconButton icon="share" label="Chia sẻ phòng" onClick={onShare} />
      </div>
      <div className={`text-small muted ${styles.address}`}>
        <Icon name="location_on" color="var(--color-accent)" />
        {details.address}
      </div>
      <div className={styles.priceRow}>
        <span className={styles.bigPrice}>{formatVnd(room.price)}</span>
        <span className="muted">/tháng</span>
      </div>
      <div className={styles.facts}>
        {details.facts.map((fact) => (
          <span key={fact.label} className={styles.fact}>
            <Icon name={fact.icon} color="var(--color-text-muted)" />
            {fact.label}
          </span>
        ))}
      </div>
    </div>
  );
}
