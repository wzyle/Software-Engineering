import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { LinkButton } from "@/components/ui/LinkButton";
import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import type { DestinationCommute } from "@/services/searchApi";
import { CommuteBoxes } from "@/features/map/components/CommuteBoxes";
import { formatFee, formatNumber, formatVnd } from "@/lib/formatters";
import type { Evaluation } from "@/types/preferences";
import type { Room } from "@/types/room";
import type { ViewMode } from "./ViewModeSwitch";
import styles from "./RoomColumn.module.css";

interface RoomColumnProps {
  room: Room;
  tags: readonly string[];
  /** One entry per destination of the search. */
  commutes: readonly DestinationCommute[];
  /** Every amenity listed by one of the compared rooms. */
  amenities: readonly string[];
  mode: ViewMode;
  evaluation: Evaluation | null;
  searchId?: string;
  recommended: boolean;
  onRemove: (id: string) => void;
  onOpenMap: (id: string) => void;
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
  commutes,
  amenities,
  mode,
  evaluation,
  searchId,
  recommended,
  onRemove,
  onOpenMap,
}: RoomColumnProps) {
  const [params] = useSearchParams();
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const { fees, images } = room;
  const photoIndex = selectedPhoto < images.length ? selectedPhoto : 0;

  return (
    <article className={styles.card} aria-label={room.name}>
      <section>
        <div className={styles.photo}>
          <PhotoPlaceholder
            src={images[photoIndex]}
            label={images.length > 1 ? `Ảnh phòng ${photoIndex + 1}` : "Ảnh minh họa"}
            className={styles.photoFill}
          />
          <IconButton
            icon="close"
            label={`Bỏ ${room.name} khỏi so sánh`}
            variant="surface"
            size={36}
            className={styles.remove}
            onClick={() => onRemove(room.id)}
          />
        </div>
        {images.length > 1 && (
          <div className={styles.photoNavigation} role="group" aria-label={`Ảnh của ${room.name}`}>
            <IconButton
              icon="chevron_left"
              label="Ảnh trước"
              size={40}
              onClick={() => setSelectedPhoto((photoIndex + images.length - 1) % images.length)}
            />
            <span className="text-small" aria-live="polite">
              Ảnh {photoIndex + 1} / {images.length}
            </span>
            <IconButton
              icon="chevron_right"
              label="Ảnh tiếp theo"
              size={40}
              onClick={() => setSelectedPhoto((photoIndex + 1) % images.length)}
            />
          </div>
        )}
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
          <Link to={ROUTES.room(room.id, searchId, params)} className={styles.name}>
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
        <h3>Di chuyển</h3>
        {commutes.length === 0 && <p className="text-small muted">Chưa đặt điểm đến</p>}
        {commutes.map(({ destination, commute }) => (
          <div key={destination.n}>
            <p className="text-small">
              <b>Đến {destination.n}</b>
            </p>
            <CommuteBoxes commute={commute} columns={2} showWalk />
          </div>
        ))}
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

      <section data-sec="amen" className={mode === "amen" ? styles.highlight : ""}>
        <h3>Tiện ích</h3>
        <ul className={styles.amenities}>
          {amenities.map((amenity) => {
            const has = room.amen.includes(amenity);
            return (
              <li key={amenity} className={has ? "" : styles.missing}>
                <Icon
                  name={has ? "check" : "close"}
                  color={has ? "var(--color-success)" : "var(--color-text-muted)"}
                />
                {amenity}
                {!has && <span className="sr-only"> (tin đăng không ghi)</span>}
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h3>Chi phí</h3>
        <div className={styles.fees}>
          <FeeLine label="Điện" value={formatFee(fees.e, "/kWh")} />
          <FeeLine label="Nước" value={formatFee(fees.w, "/người")} />
          <FeeLine label="Internet" value={formatFee(fees.i)} />
          <FeeLine label="Giữ xe" value={formatFee(fees.p)} />
          <FeeLine label="Tiền cọc" value={`${formatNumber(room.dep)} tháng`} />
        </div>
      </section>

      <section className={styles.actions}>
        <LinkButton to={ROUTES.room(room.id, searchId, params)} variant="secondary" fullWidth>
          Chi tiết phòng
          <span className="sr-only"> {room.name}</span>
        </LinkButton>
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
