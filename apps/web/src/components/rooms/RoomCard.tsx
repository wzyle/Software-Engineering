import { Link } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { formatVnd } from "@/lib/formatters";
import type { Room } from "@/types/room";
import styles from "./RoomCard.module.css";

interface RoomCardProps {
  room: Room;
  /** Match score 0–100, omitted until an analysis has run. */
  score?: number;
  commuteText: string;
  saved: boolean;
  onToggleSave: () => void;
}

/** Vertical room card. The area/district line is a stretched link, so the whole card is clickable. */
export function RoomCard({ room, score, commuteText, saved, onToggleSave }: RoomCardProps) {
  return (
    <article className={styles.card}>
      <div className={styles.photo}>
        <PhotoPlaceholder src={room.images[0]} label="Ảnh minh họa" className={styles.photoFill} />
        <IconButton
          icon="favorite"
          label={saved ? "Bỏ lưu phòng" : "Lưu phòng"}
          variant="surface"
          active={saved}
          activeColor="var(--color-danger)"
          className={styles.save}
          onClick={onToggleSave}
        />
      </div>
      <div className={styles.body}>
        <div className={styles.top}>
          <div className={styles.priceRow}>
            <span className={styles.price}>{formatVnd(room.price)}</span>
            <span className="text-small muted">/tháng</span>
          </div>
          {score !== undefined && <ScoreBadge score={score} />}
        </div>
        <Link to={ROUTES.room(room.id)} className={styles.link}>
          {room.area} m²<span className="muted"> · </span>
          {room.district}
          <span className="sr-only">, {room.name}</span>
        </Link>
        <div className={`text-small muted ellipsis`}>{room.addr}</div>
        <div className={styles.commute}>
          <Icon name="schedule" color="var(--color-accent)" />
          {commuteText}
        </div>
        <div className={`text-small muted ellipsis`}>{room.pros}</div>
      </div>
    </article>
  );
}
