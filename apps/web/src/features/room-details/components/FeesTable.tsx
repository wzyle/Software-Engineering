import { Icon } from "@/components/ui/Icon";
import type { RoomDetails } from "@/types/room";
import styles from "./RoomDetails.module.css";

function Row({
  icon,
  label,
  children,
}: {
  icon: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.feeRow}>
      <span className={styles.feeLabel}>
        <Icon name={icon} color="var(--color-text-muted)" />
        {label}
      </span>
      <span>{children}</span>
    </div>
  );
}

/** Monthly costs, contract length, deposit and payment day. */
export function FeesTable({ details }: { details: RoomDetails }) {
  return (
    <div className={styles.fees}>
      {details.fees.map((fee) => (
        <Row key={fee.label} icon={fee.icon} label={fee.label}>
          <b>{fee.value}</b>
          <span className="text-small muted">{fee.unit}</span>
        </Row>
      ))}
      <Row icon="description" label="Thời hạn hợp đồng">
        <b>{details.contract}</b>
      </Row>
      <Row icon="savings" label="Tiền cọc">
        <b>{details.deposit}</b>
      </Row>
      <Row icon="event" label="Ngày đóng tiền">
        <b>{details.paymentDay}</b>
      </Row>
    </div>
  );
}
