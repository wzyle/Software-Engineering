import { Button } from "@/components/ui/Button";
import styles from "./RoomDetails.module.css";

interface ActionButtonsProps {
  compared: boolean;
  /** Lay the buttons out in a row (mobile bar) instead of a full-width column. */
  row?: boolean;
  saved: boolean;
  onSave: () => void;
  onToggleCompare: () => void;
  onOpenMap: () => void;
}

export function ActionButtons({
  compared,
  row = false,
  saved,
  onSave,
  onToggleCompare,
  onOpenMap,
}: ActionButtonsProps) {
  return (
    <div className={row ? styles.actionsRow : styles.actionsColumn}>
      <Button
        data-test="save-room"
        variant="primary"
        iconLeft="favorite"
        fullWidth={!row}
        aria-pressed={saved}
        onClick={onSave}
      >
        {saved ? "Đã lưu" : "Lưu"}
      </Button>
      <Button
        variant="secondary"
        iconLeft={compared ? "check" : "compare_arrows"}
        fullWidth={!row}
        onClick={onToggleCompare}
      >
        {compared ? "Đã thêm vào so sánh" : "Thêm vào so sánh"}
      </Button>
      <Button variant="tertiary" iconLeft="map" fullWidth={!row} onClick={onOpenMap}>
        Xem bản đồ
      </Button>
    </div>
  );
}
