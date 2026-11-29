import { useState } from "react";
import { ROUTES } from "@/app/routes";
import { RoomCard } from "@/components/rooms/RoomCard";
import { RoomCardSkeleton } from "@/components/rooms/RoomCardSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkButton } from "@/components/ui/LinkButton";
import { useRooms } from "@/hooks/useRooms";
import styles from "./FeaturedRooms.module.css";

const FEATURED_COUNT = 6;

export function FeaturedRooms() {
  const { resource, reload } = useRooms();
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());
  const rooms = resource.status === "ready" ? resource.data : [];

  const toggleSave = (id: string) =>
    setSaved((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className={`wrap ${styles.section}`}>
      <div className={styles.head}>
        <div className={styles.title}>
          <h2 className="text-h2">Phòng nổi bật</h2>
          <p className="text-small muted">Một số phòng đang trống, xếp theo giá từ thấp đến cao.</p>
        </div>
        <LinkButton to={ROUTES.search} variant="tertiary" iconRight="arrow_forward">
          Xem tất cả
        </LinkButton>
      </div>
      {resource.status === "error" ? (
        <EmptyState
          icon="cloud_off"
          message="Chưa tải được danh sách phòng. Thử lại nhé."
          actionLabel="Tải lại"
          actionVariant="secondary"
          onAction={reload}
        />
      ) : (
        <div className={styles.grid} aria-busy={resource.status === "loading"}>
          {resource.status === "loading"
            ? Array.from({ length: FEATURED_COUNT }, (_, i) => <RoomCardSkeleton key={i} />)
            : rooms
                .slice(0, FEATURED_COUNT)
                .map((room) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    commuteText="Đặt điểm đến để xem thời gian đi"
                    saved={saved.has(room.id)}
                    onToggleSave={() => toggleSave(room.id)}
                  />
                ))}
        </div>
      )}
    </section>
  );
}
