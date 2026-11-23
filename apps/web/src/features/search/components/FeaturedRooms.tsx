import { useState } from "react";
import { Link } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { RoomCard } from "@/components/rooms/RoomCard";
import { RoomCardSkeleton } from "@/components/rooms/RoomCardSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { useRooms } from "@/hooks/useRooms";
import { useScoring } from "@/hooks/useScoring";
import { estimateCommute } from "@/lib/commute";
import type { Room } from "@/types/room";
import styles from "./FeaturedRooms.module.css";

const FEATURED_COUNT = 6;

export function FeaturedRooms() {
  const { resource, reload } = useRooms();
  const [saved, setSaved] = useState<ReadonlySet<number>>(new Set());
  const rooms = resource.status === "ready" ? resource.data : [];
  const scoring = useScoring(rooms);

  const toggleSave = (id: number) =>
    setSaved((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const commuteText = (room: Room) =>
    scoring.destination
      ? `${estimateCommute(room, scoring.destination).moto.min} phút đến ${scoring.destination.n}`
      : "Chưa đặt điểm đến";

  return (
    <section className={`wrap ${styles.section}`}>
      <div className={styles.head}>
        <div className={styles.title}>
          <h2 className="text-h2">Phòng nổi bật</h2>
          <p className="text-small muted">Điểm phù hợp tính theo giá, vị trí và tiện nghi.</p>
        </div>
        <Link to={ROUTES.search} className={styles.all}>
          Xem tất cả
          <Icon name="arrow_forward" />
        </Link>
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
                    score={scoring.evaluate(room)?.total}
                    commuteText={commuteText(room)}
                    saved={saved.has(room.id)}
                    onToggleSave={() => toggleSave(room.id)}
                  />
                ))}
        </div>
      )}
    </section>
  );
}
