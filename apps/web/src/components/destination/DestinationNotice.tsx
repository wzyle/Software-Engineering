import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import styles from "./DestinationNotice.module.css";

interface DestinationNoticeProps {
  destination: string | null;
  onSet: () => void;
}

/** One-line status of the commute destination with a button to set or change it. */
export function DestinationNotice({ destination, onSet }: DestinationNoticeProps) {
  if (!destination) {
    return (
      <div className={styles.row}>
        <span className={`${styles.label} ${styles.strong}`}>
          <Icon name="pin_drop" color="var(--color-accent)" />
          Chưa đặt điểm đến
        </span>
        <Button variant="secondary" iconLeft="add_location" onClick={onSet}>
          Đặt điểm đến
        </Button>
      </div>
    );
  }
  return (
    <div className={styles.row}>
      <span className={`${styles.label} muted`}>
        <Icon name="schedule" color="var(--color-accent)" />
        Thời gian di chuyển đến điểm đến của bạn: <b className={styles.name}>{destination}</b>
      </span>
      <Button variant="tertiary" onClick={onSet}>
        Đổi điểm đến
      </Button>
    </div>
  );
}
