import { useState } from "react";
import { Link } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { LinkButton } from "@/components/ui/LinkButton";
import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { AMENITIES } from "@/data/amenities";
import { CommuteBoxes } from "@/features/map/components/CommuteBoxes";
import { estimateCommute } from "@/lib/commute";
import { formatFee, formatNumber, formatVnd } from "@/lib/formatters";
import type { Evaluation, Tradeoff } from "@/types/preferences";
import type { Place, Room } from "@/types/room";
import type { ViewMode } from "./ViewModeSwitch";
import styles from "./RoomColumn.module.css";

interface RoomColumnProps {
  room: Room;
  tags: readonly string[];
  destination: Place | null;
  mode: ViewMode;
  evaluation: Evaluation | null;
  tradeoff: Tradeoff | null;
  recommended: boolean;
  onRemove: (id: number) => void;
  onOpenMap: (id: number) => void;
}

function Tag({ icon, children }: { icon: string; children: string }) {
  return (
    <span className={styles.tag}>
      <Icon name={icon} size={16} color="var(--color-accent)" />
      {children}
    </span>
  );
}

/** One room's column in the comparison grid. Sections share rows with sibling columns (subgrid). */
export function RoomColumn({
  room,
  tags,
  destination,
  mode,
  evaluation,
  tradeoff,
  recommended,
  onRemove,
  onOpenMap,
}: RoomColumnProps) {
  const [phoneVisible, setPhoneVisible] = useState(false);
  const commute = destination ? estimateCommute(room, destination) : null;
  const { fees } = room;

  return (
    <article className={styles.card} aria-label={room.name}>
      <section>
        <div className={styles.photo}>
          <PhotoPlaceholder iconSize={20} className={styles.photoFill} />
          <IconButton
            icon="close"
            label={`Bỏ ${room.name} khỏi so sánh`}
            variant="surface"
            size={36}
            className={styles.remove}
            onClick={() => onRemove(room.id)}
          />
        </div>
        <div className={styles.head}>
          {tags.length > 0 && (
            <div className={styles.tags}>
              {tags.map((tag) => (
                <Tag key={tag} icon="check">
                  {tag}
                </Tag>
              ))}
            </div>
          )}
          {evaluation && (
            <div className={styles.scoreRow}>
              <ScoreBadge score={evaluation.total} />
              <span className={`text-small ${styles.bold}`}>{evaluation.label}</span>
              {recommended && <Tag icon="thumb_up">Khuyên chọn</Tag>}
            </div>
          )}
          <Link to={ROUTES.room(room.id)} className={styles.name}>
            {room.name}
          </Link>
          <div>
            <span className={styles.price}>{formatVnd(room.price)}</span>
            <span className="text-small muted">/tháng</span>
          </div>
          <div className="text-small muted">
            {room.area} m² · {room.dims} · {room.district}
          </div>
        </div>
      </section>

      <section data-sec="commute" className={mode === "commute" ? styles.highlight : ""}>
        <h3>Di chuyển{destination ? ` đến ${destination.n}` : ""}</h3>
        {commute ? (
          <CommuteBoxes commute={commute} columns={2} showWalk />
        ) : (
          <p className="text-small muted">Chưa đặt điểm đến</p>
        )}
      </section>

      <section>
        <div className={styles.proCon}>
          <Icon name="add_circle" color="var(--color-success)" />
          <span>
            <span className="sr-only">Ưu điểm: </span>
            {room.pros}
          </span>
        </div>
        <div className={styles.proCon}>
          <Icon name="remove_circle" color="var(--color-danger)" />
          <span>
            <span className="sr-only">Nhược điểm: </span>
            {room.cons}
          </span>
        </div>
      </section>

      {tradeoff && (
        <section>
          <h3>Đánh đổi</h3>
          <p className={`text-small ${styles.pretty}`}>{tradeoff.sentences.join(" ")}</p>
        </section>
      )}

      <section data-sec="amen" className={mode === "amen" ? styles.highlight : ""}>
        <h3>Tiện ích</h3>
        <ul className={styles.amenities}>
          {AMENITIES.map((amenity) => {
            const has = room.amen.includes(amenity);
            return (
              <li key={amenity} className={has ? "" : styles.missing}>
                <Icon
                  name={has ? "check" : "close"}
                  color={has ? "var(--color-success)" : "var(--color-text-muted)"}
                />
                {amenity}
                {!has && <span className="sr-only"> (không có)</span>}
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h3>Chi phí</h3>
        <div className={styles.fees}>
          <FeeLine label="Điện" value={`${formatVnd(fees.e)}/kWh`} />
          <FeeLine label="Nước" value={`${formatVnd(fees.w)}/người`} />
          <FeeLine label="Internet" value={formatFee(fees.i)} />
          <FeeLine label="Giữ xe" value={formatFee(fees.p)} />
          <FeeLine label="Tiền cọc" value={`${formatNumber(room.dep)} tháng`} />
        </div>
      </section>

      <section className={styles.actions}>
        <LinkButton to={ROUTES.room(room.id)} variant="secondary" fullWidth>
          Chi tiết phòng
          <span className="sr-only"> {room.name}</span>
        </LinkButton>
        <Button
          variant="secondary"
          fullWidth
          iconLeft="call"
          onClick={() => setPhoneVisible(!phoneVisible)}
        >
          {phoneVisible ? room.phone : "Liên hệ chủ phòng"}
        </Button>
        {phoneVisible && (
          <div className={`text-small muted ${styles.center}`}>{room.host} · chủ phòng</div>
        )}
        <Button variant="tertiary" fullWidth iconLeft="map" onClick={() => onOpenMap(room.id)}>
          Xem bản đồ
        </Button>
      </section>
    </article>
  );
}

function FeeLine({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="muted">{label}</span>
      <b>{value}</b>
    </div>
  );
}
