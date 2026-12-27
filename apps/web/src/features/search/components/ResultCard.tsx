import { useSearchParams } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { LinkButton } from "@/components/ui/LinkButton";
import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { useSavedRooms } from "@/hooks/useSavedRooms";
import { formatNumber, formatVnd } from "@/lib/formatters";
import type { DestinationCommute } from "@/services/searchApi";
import type { NearMatch } from "@/types/preferences";
import type { Room } from "@/types/room";
import styles from "./ResultCard.module.css";

interface ResultCardProps {
  room: Room;
  /** One entry per destination, empty when none is set. */
  commutes: readonly DestinationCommute[];
  score?: number;
  searchId?: string;
  near?: NearMatch;
  compared: boolean;
  onToggleCompare: () => void;
}

/** Horizontal result card. The "Xem chi tiết" link is stretched over the whole card. */
export function ResultCard({
  room,
  commutes,
  score,
  searchId,
  near,
  compared,
  onToggleCompare,
}: ResultCardProps) {
  const [params] = useSearchParams();
  const { isSaved, toggle } = useSavedRooms();
  const saved = isSaved(room.id);
  return (
    <article className={styles.card}>
      <div className={styles.photo}>
        <PhotoPlaceholder src={room.images[0]} label="Ảnh minh họa" className={styles.photoFill} />
        <IconButton
          icon="favorite"
          data-test="save-toggle"
          label={saved ? "Bỏ lưu phòng" : "Lưu phòng"}
          variant="surface"
          active={saved}
          activeColor="var(--color-danger)"
          className={styles.save}
          onClick={() => toggle(room.id)}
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
        {near && (
          <div className={styles.tags}>
            <span className={styles.tag}>Vượt ngân sách {formatNumber(near.over)} đ/tháng</span>
            <span className={styles.tag}>Gần hơn {near.closer} phút so với trung bình</span>
          </div>
        )}
        <div className={styles.meta}>
          {room.area} m²<span className="muted"> · </span>
          {room.district}
        </div>
        <div className="text-small muted ellipsis">{room.addr}</div>
        {commutes.length === 0 && (
          <div className={`text-small ${styles.row}`}>
            <Icon name="schedule" color="var(--color-accent)" />
            Chưa đặt điểm đến
          </div>
        )}
        {commutes.map(({ destination, commute }) => (
          <div key={destination.n} className={`text-small ${styles.row}`}>
            <Icon name="schedule" color="var(--color-accent)" />
            {commute.moto.min} phút xe máy đến {destination.n}
            {commute.moto.estimated ? " (ước tính)" : ""}
            {commute.metro ? ` · Metro ${commute.metro.min} phút` : ""}
          </div>
        ))}
        {room.pros && (
          <div className={`text-small muted ${styles.row}`}>
            <Icon name="info" color="var(--color-text-muted)" />
            <span className={styles.pros}>{room.pros}</span>
          </div>
        )}
        <div className={styles.footer}>
          <label className={styles.compare}>
            <input type="checkbox" checked={compared} onChange={onToggleCompare} />
            So sánh
            <span className="sr-only"> phòng {room.name}</span>
          </label>
          <LinkButton
            to={ROUTES.room(room.id, searchId, params)}
            variant="tertiary"
            iconRight="arrow_forward"
            className={styles.detail}
          >
            Xem chi tiết
            <span className="sr-only"> {room.name}</span>
          </LinkButton>
        </div>
      </div>
    </article>
  );
}
