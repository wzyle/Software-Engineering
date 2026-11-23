import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useSavedRoomIds } from "@/hooks/useRooms";
import { MAX_COMPARE_ROOMS } from "@/services/browserStores";
import { formatVnd } from "@/lib/formatters";
import type { Room } from "@/types/room";
import styles from "./PickSavedDialog.module.css";

interface PickSavedDialogProps {
  open: boolean;
  rooms: readonly Room[];
  selectedIds: readonly number[];
  onToggle: (id: number) => void;
  onClose: () => void;
}

/** Lets the user add saved rooms to the comparison, up to the limit. */
export function PickSavedDialog({
  open,
  rooms,
  selectedIds,
  onToggle,
  onClose,
}: PickSavedDialogProps) {
  const saved = useSavedRoomIds();
  const full = selectedIds.length >= MAX_COMPARE_ROOMS;
  const savedRooms =
    saved.status === "ready"
      ? saved.data.flatMap((id) => {
          const room = rooms.find((r) => r.id === id);
          return room ? [room] : [];
        })
      : [];

  return (
    <Dialog
      open={open}
      title="Thêm phòng từ đã lưu"
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          Xong
        </Button>
      }
    >
      <p className={`text-small muted ${styles.count}`}>
        Đã chọn {selectedIds.length}/{MAX_COMPARE_ROOMS} phòng.
      </p>
      {saved.status === "loading" && <p className="text-small">Đang tải phòng đã lưu…</p>}
      <div className={styles.list}>
        {savedRooms.map((room) => {
          const on = selectedIds.includes(room.id);
          const disabled = !on && full;
          return (
            <label key={room.id} className={`${styles.pick} ${disabled ? styles.disabled : ""}`}>
              <input
                type="checkbox"
                checked={on}
                disabled={disabled}
                onChange={() => onToggle(room.id)}
              />
              <span className={styles.text}>
                <span className={styles.name}>{room.name}</span>
                <span className="text-small muted">
                  {room.district} · {room.area} m²
                </span>
              </span>
              <b className={styles.price}>{formatVnd(room.price)}</b>
            </label>
          );
        })}
      </div>
      {full && <p className={`text-small muted ${styles.limit}`}>Chỉ so sánh tối đa 4 phòng.</p>}
    </Dialog>
  );
}
