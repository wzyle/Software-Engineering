import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { formatVnd } from "@/lib/formatters";
import type { Room } from "@/types/room";
import { ActionButtons } from "./ActionButtons";
import styles from "./RoomDetails.module.css";

interface MobileActionBarProps {
  room: Room;
  score: number | undefined;
  compared: boolean;
  saved: boolean;
  onSave: () => void;
  onToggleCompare: () => void;
  onOpenMap: () => void;
}

/** Sticky bottom bar with price and actions, visible on narrow screens only. */
export function MobileActionBar({
  room,
  score,
  compared,
  saved,
  onSave,
  onToggleCompare,
  onOpenMap,
}: MobileActionBarProps) {
  return (
    <div className={styles.mobileBar}>
      <div className={`wrap ${styles.mobileInner}`}>
        <div className={styles.mobilePrice}>
          <div className={styles.priceRow}>
            <span className={styles.price}>{formatVnd(room.price)}</span>
            <span className="text-small muted">/tháng</span>
          </div>
          {score !== undefined && <ScoreBadge score={score} />}
        </div>
        <ActionButtons
          row
          compared={compared}
          saved={saved}
          onSave={onSave}
          onToggleCompare={onToggleCompare}
          onOpenMap={onOpenMap}
        />
      </div>
    </div>
  );
}
