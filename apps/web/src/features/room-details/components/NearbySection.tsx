import { useCallback } from "react";
import type { NearbyResult } from "../../../../../api/src/modules/rooms/nearby.service";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useResource } from "@/hooks/useResource";
import { formatKm } from "@/lib/formatters";
import { apiRequest } from "@/services/searchApi";
import styles from "./NearbySection.module.css";

const categories = [
  ["supermarket", "Siêu thị", "local_grocery_store"],
  ["gym", "Phòng gym", "fitness_center"],
  ["food", "Ăn uống", "restaurant"],
] as const;

export function NearbySection({ roomId }: { roomId: string }) {
  const load = useCallback(
    (signal: AbortSignal) =>
      apiRequest<NearbyResult>(
        "/rooms/" + encodeURIComponent(roomId) + "/nearby",
        "GET",
        undefined,
        signal,
      ),
    [roomId],
  );
  const { resource, reload } = useResource(roomId, load);
  if (resource.status === "loading")
    return (
      <p role="status" className="muted">
        Đang tìm địa điểm gần phòng…
      </p>
    );
  if (
    resource.status === "error" ||
    !Array.isArray(resource.data?.items) ||
    !Number.isFinite(resource.data.radiusMeters)
  )
    return (
      <div className={styles.warning}>
        <p role="status">Chưa tải được tiện ích từ OpenStreetMap.</p>
        <Button variant="secondary" iconLeft="refresh" onClick={reload}>
          Thử lại
        </Button>
      </div>
    );
  const { items, radiusMeters } = resource.data;
  // The API returns bus stops only when they are close, nearest first.
  const busStop = items.find((item) => item.category === "bus_stop");
  return (
    <>
      {busStop && (
        <p className={styles.tag}>
          <Icon name="directions_bus" color="var(--color-accent)" />
          Gần trạm xe buýt · {busStop.distanceMeters} m
        </p>
      )}
      <p className="text-small muted">
        Trong bán kính {formatKm(radiusMeters / 1000)}, tính theo đường thẳng.
      </p>
      <div className={styles.groups}>
        {categories.map(([key, title, icon]) => {
          const group = items.filter((item) => item.category === key);
          return (
            <section key={key}>
              <h3>
                <Icon name={icon} color="var(--color-accent)" />
                {title}
              </h3>
              {group.length === 0 ? (
                <p className="text-small muted">Chưa có dữ liệu</p>
              ) : (
                <ul>
                  {group.map((item) => (
                    <li key={item.id}>
                      <a
                        href={"https://www.openstreetmap.org/" + item.id}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.name}
                      </a>
                      <span>{item.distanceMeters} m</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <a
        className="text-caption muted"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
      >
        © OpenStreetMap contributors
      </a>
    </>
  );
}
