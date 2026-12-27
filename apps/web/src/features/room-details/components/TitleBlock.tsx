import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { formatVnd } from "@/lib/formatters";
import type { Room, RoomDetails } from "@/types/room";
import styles from "./RoomDetails.module.css";

interface TitleBlockProps {
  room: Room;
  details: RoomDetails;
  onShare: () => void;
  onReport: () => void;
}

export function TitleBlock({ room, details, onShare, onReport }: TitleBlockProps) {
  return (
    <div className={styles.title}>
      <div className={styles.metaRow}>
        {details.typeLabel && <span className={styles.tag}>{details.typeLabel}</span>}
        <span className="text-caption muted">
          Cập nhật {details.updatedDate} lúc {details.updatedTime}
        </span>
      </div>
      <div className={styles.titleRow}>
        <h1 className={styles.h1}>{room.name}</h1>
        <IconButton icon="share" label="Chia sẻ phòng" onClick={onShare} />
        <IconButton data-test="report-open" icon="flag" label="Báo cáo tin" onClick={onReport} />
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
