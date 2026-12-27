import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { RoomCardSkeleton } from "@/components/rooms/RoomCardSkeleton";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import { useSavedRooms, type SavedRoomDto } from "@/hooks/useSavedRooms";
import { formatVnd } from "@/lib/formatters";
import { compareStore, MAX_COMPARE_ROOMS } from "@/services/browserStores";
import styles from "./SavedRoomsPage.module.css";

const UNAVAILABLE = { RENTED: "Đã được thuê", REMOVED: "Tin đăng đã gỡ" };

export function SavedRoomsPage() {
  const { token, items, failed, reload, toggle, askLogin } = useSavedRooms();
  const navigate = useNavigate();
  // A room may have been rented or removed since the list was last loaded.
  useEffect(() => {
    reload();
  }, [reload]);
  const [picked, setPicked] = useState<readonly string[]>([]);
  // A picked room that was removed or rented since no longer counts.
  const chosen = picked.filter((id) =>
    items?.some((item) => item.roomId === id && item.status === "AVAILABLE"),
  );

  const pick = (id: string) =>
    setPicked(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  const compare = () => {
    compareStore.set(chosen);
    navigate(ROUTES.compare);
  };

  const content = !token ? (
    <EmptyState
      icon="lock"
      message="Đăng nhập để xem phòng đã lưu."
      actionLabel="Đăng nhập"
      onAction={askLogin}
    />
  ) : failed ? (
    <EmptyState
      icon="cloud_off"
      message="Chưa tải được phòng đã lưu."
      actionLabel="Thử lại"
      onAction={reload}
    />
  ) : !items ? (
    <div className={styles.grid} aria-busy="true">
      {Array.from({ length: 3 }, (_, i) => (
        <RoomCardSkeleton key={i} />
      ))}
    </div>
  ) : items.length === 0 ? (
    <EmptyState
      icon="favorite"
      message="Bạn chưa lưu phòng nào."
      actionLabel="Tìm phòng"
      onAction={() => navigate(ROUTES.search)}
    />
  ) : (
    <>
      <div className={styles.compare}>
        <p className="text-small muted">
          Chọn 2 đến {MAX_COMPARE_ROOMS} phòng còn trống để so sánh. Đã chọn {chosen.length}.
        </p>
        <Button
          data-test="compare-saved"
          iconLeft="compare_arrows"
          disabled={chosen.length < 2}
          onClick={compare}
        >
          So sánh
        </Button>
      </div>
      <ul className={styles.grid}>
        {items.map((item) => (
          <SavedRoomCard
            key={item.roomId}
            item={item}
            picked={chosen.includes(item.roomId)}
            full={chosen.length >= MAX_COMPARE_ROOMS}
            onPick={() => pick(item.roomId)}
            onRemove={() => toggle(item.roomId)}
          />
        ))}
      </ul>
    </>
  );

  return (
    <div className={`wrap ${styles.page}`}>
      <h1 className="text-h2">Phòng đã lưu</h1>
      {content}
    </div>
  );
}

interface SavedRoomCardProps {
  item: SavedRoomDto;
  picked: boolean;
  /** The comparison limit is reached. */
  full: boolean;
  onPick: () => void;
  onRemove: () => void;
}

function SavedRoomCard({ item, picked, full, onPick, onRemove }: SavedRoomCardProps) {
  const { roomId, title, price, area, district, status, thumbnail } = item;
  return (
    <li className={styles.card} data-test="saved-room">
      <PhotoPlaceholder src={thumbnail ?? undefined} label={title} className={styles.photo} />
      <IconButton
        data-test="remove-saved"
        icon="favorite"
        label={`Bỏ lưu ${title}`}
        variant="surface"
        active
        activeColor="var(--color-danger)"
        className={styles.remove}
        onClick={onRemove}
      />
      <div className={styles.body}>
        <strong>{formatVnd(price)} /tháng</strong>
        {status === "AVAILABLE" ? (
          <Link to={ROUTES.room(roomId)}>{title}</Link>
        ) : (
          <>
            <span>{title}</span>
            <span className={styles.unavailable}>Không còn trống: {UNAVAILABLE[status]}</span>
          </>
        )}
        <span className="text-small muted">
          {area} m² · {district}
        </span>
        {status === "AVAILABLE" && (
          <label className={styles.pick}>
            <input type="checkbox" checked={picked} disabled={!picked && full} onChange={onPick} />
            So sánh
            <span className="sr-only"> {title}</span>
          </label>
        )}
      </div>
    </li>
  );
}
