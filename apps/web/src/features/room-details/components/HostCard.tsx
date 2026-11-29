import { Button } from "@/components/ui/Button";
import type { HostInfo } from "@/types/room";
import styles from "./RoomDetails.module.css";

interface HostCardProps {
  host: HostInfo;
  phoneVisible: boolean;
  onRevealPhone: () => void;
}

export function HostCard({ host, phoneVisible, onRevealPhone }: HostCardProps) {
  return (
    <div className={styles.stack}>
      <div className={styles.host}>
        <span className={styles.avatar} aria-hidden="true">
          {host.initial}
        </span>
        <div>
          <div className={styles.bold}>{host.name}</div>
          {host.zalo && <div className="text-small muted">Zalo: {host.zalo}</div>}
        </div>
      </div>
      {host.phone && (
        <Button variant="secondary" iconLeft="call" fullWidth onClick={onRevealPhone}>
          {phoneVisible ? host.phone : `Hiện số ${host.masked}`}
        </Button>
      )}
    </div>
  );
}
