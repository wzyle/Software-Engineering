import { Icon } from "@/components/ui/Icon";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { estimateCommute } from "@/lib/commute";
import { formatVnd } from "@/lib/formatters";
import type { Place, Room, RoomDetails } from "@/types/room";
import { ActionButtons } from "./ActionButtons";
import { HostCard } from "./HostCard";
import styles from "./RoomDetails.module.css";

interface SummaryAsideProps {
  room: Room;
  details: RoomDetails;
  destination: Place | null;
  score: number | undefined;
  compared: boolean;
  phoneVisible: boolean;
  onSave: () => void;
  onToggleCompare: () => void;
  onOpenMap: () => void;
  onRevealPhone: () => void;
}

/** Sticky sidebar: price, score, actions, host contact and listing source. */
export function SummaryAside({
  room,
  details,
  destination,
  score,
  compared,
  phoneVisible,
  onSave,
  onToggleCompare,
  onOpenMap,
  onRevealPhone,
}: SummaryAsideProps) {
  return (
    <aside className={styles.summary} aria-label="Tóm tắt phòng">
      <div className={styles.summaryTop}>
        <div>
          <div className={styles.priceRow}>
            <span className={styles.bigPrice}>{formatVnd(room.price)}</span>
            <span className="muted">/tháng</span>
          </div>
          <div className="text-small muted">
            {room.area} m² · {room.district}
          </div>
        </div>
        {score !== undefined && <ScoreBadge score={score} />}
      </div>
      {destination && (
        <div className={`text-small ${styles.commuteLine}`}>
          <Icon name="schedule" color="var(--color-accent)" />
          {estimateCommute(room, destination).moto.min} phút đến {destination.n}
        </div>
      )}
      <div className={styles.desktopOnly}>
        <ActionButtons
          compared={compared}
          onSave={onSave}
          onToggleCompare={onToggleCompare}
          onOpenMap={onOpenMap}
        />
      </div>
      <hr className={styles.rule} />
      <span className="text-caption muted">Liên hệ</span>
      <HostCard host={details.host} phoneVisible={phoneVisible} onRevealPhone={onRevealPhone} />
      <hr className={styles.rule} />
      <div className={`text-small muted ${styles.source}`}>
        <a href={details.source.url} target="_blank" rel="noopener noreferrer">
          Nguồn tin đăng: {details.source.name}
          <Icon name="open_in_new" />
        </a>
        <span>Cập nhật lần cuối: {details.updatedDate}</span>
      </div>
    </aside>
  );
}
