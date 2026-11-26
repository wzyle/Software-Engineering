import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import { formatVnd } from "@/lib/formatters";
import type { Room } from "@/types/room";
import { COMPARE_LIMIT } from "../constants";
import styles from "./CompareBar.module.css";

interface CompareBarProps {
  rooms: readonly Room[];
  onRemove: (id: string) => void;
  onClear: () => void;
  onView: () => void;
}

/** Fixed bottom bar listing the rooms picked for comparison. */
export function CompareBar({ rooms, onRemove, onClear, onView }: CompareBarProps) {
  if (rooms.length === 0) return null;
  return (
    <div className={styles.bar} role="region" aria-label="Phòng đang so sánh">
      <div className={`wrap ${styles.inner}`}>
        <div className={styles.title}>
          <span className={styles.strong}>So sánh phòng</span>
          <span className="text-small muted">
            {rooms.length}/{COMPARE_LIMIT} phòng
          </span>
        </div>
        <div className={styles.slots}>
          {Array.from({ length: COMPARE_LIMIT }, (_, index) => {
            const room = rooms[index];
            return room ? (
              <div key={room.id} className={styles.slot}>
                <PhotoPlaceholder src={room.images[0]} iconSize={20} className={styles.thumb} />
                <div className={styles.slotText}>
                  <div className={`text-small ellipsis ${styles.slotPrice}`}>
                    {formatVnd(room.price)}
                  </div>
                  <div className="text-caption muted ellipsis">
                    {room.area} m² · {room.district}
                  </div>
                </div>
                <IconButton
                  icon="close"
                  label={`Bỏ phòng ${room.district} khỏi so sánh`}
                  size={36}
                  onClick={() => onRemove(room.id)}
                />
              </div>
            ) : (
              <div key={`empty-${index}`} className={`${styles.slot} ${styles.empty}`}>
                <Icon name="add" />
                Thêm phòng
              </div>
            );
          })}
        </div>
        <div className={styles.actions}>
          <Button variant="tertiary" onClick={onClear}>
            Bỏ chọn
          </Button>
          <Button variant="primary" disabled={rooms.length < 2} onClick={onView}>
            Xem so sánh
          </Button>
        </div>
      </div>
    </div>
  );
}
