import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { BUS_ROUTE_ALTERNATIVE, estimateCommute } from "@/lib/commute";
import { formatKm } from "@/lib/formatters";
import { compassDirection, nearestStation } from "@/lib/geo";
import { placeService } from "@/services";
import type { Place, Room } from "@/types/room";
import styles from "./RoomDetails.module.css";

const QUICK_PLACES = ["ĐH Bách Khoa", "Tòa nhà Bitexco (Q.1)"] as const;

interface CommuteSectionProps {
  room: Room;
  destination: Place | null;
  onSetDestination: (name: string) => void;
  onOpenDestinationDialog: () => void;
}

/** Destination picker plus estimated travel times by motorbike, metro, bus and on foot. */
export function CommuteSection({
  room,
  destination,
  onSetDestination,
  onOpenDestinationDialog,
}: CommuteSectionProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const apply = (text: string) => {
    const place = placeService.findPlace(text);
    if (!place) {
      setError("Chưa tìm thấy địa điểm. Chọn một gợi ý hoặc nhập tên khác.");
      return;
    }
    setError("");
    setValue("");
    onSetDestination(place.n);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    apply(value);
  };

  const commute = destination ? estimateCommute(room, destination) : null;
  const station = nearestStation(room);
  const stationMeters = Math.round((station.distance * 1000) / 10) * 10;
  const busStopMeters = 150 + ((room.id * 37) % 250);

  return (
    <div className={styles.stack}>
      <form onSubmit={handleSubmit} className={styles.commuteForm}>
        <div className={styles.inputRow}>
          <Input
            label="Điểm đến"
            iconLeft="location_on"
            placeholder="Tên trường, công ty hoặc địa chỉ"
            value={value}
            error={error || undefined}
            className={styles.grow}
            onChange={(event) => {
              setValue(event.target.value);
              setError("");
            }}
          />
          <Button variant="secondary" type="submit" style={{ marginBottom: error ? 26 : 0 }}>
            Áp dụng
          </Button>
        </div>
        <div className={styles.chips}>
          {QUICK_PLACES.map((name) => (
            <Chip
              key={name}
              label={name}
              selected={destination?.n === name}
              onClick={() => apply(name)}
            />
          ))}
        </div>
      </form>
      {!destination || !commute ? (
        <div className={styles.commuteEmpty}>
          <Icon name="pin_drop" size={24} color="var(--color-accent)" />
          <div className={styles.emptyText}>
            <div className={styles.bold}>Chưa đặt điểm đến</div>
            <div className="text-small muted">
              Chọn hoặc nhập nơi đi học, đi làm để xem thời gian di chuyển.
            </div>
          </div>
          <Button variant="secondary" iconLeft="add_location" onClick={onOpenDestinationDialog}>
            Đặt điểm đến
          </Button>
        </div>
      ) : (
        <>
          <div className={styles.destRow}>
            <span className={styles.destName}>
              <Icon name="school" color="var(--color-accent)" />
              Đến {destination.n}
            </span>
            <Button variant="tertiary" onClick={onOpenDestinationDialog}>
              Đổi điểm đến
            </Button>
          </div>
          <div className={styles.commuteGrid}>
            <CommuteCell icon="two_wheeler" value={`${commute.moto.min} phút`}>
              Xe máy · {formatKm(commute.moto.km)}
            </CommuteCell>
            <CommuteCell
              icon="subway"
              value={commute.metro ? `${commute.metro.min} phút` : "Không có"}
            >
              Metro · ga {station.station.n}, cách {stationMeters} m
            </CommuteCell>
            <CommuteCell icon="directions_bus" value={`${commute.bus.min} phút`}>
              Xe buýt · tuyến {commute.bus.route}, {BUS_ROUTE_ALTERNATIVE[commute.bus.route]} · trạm
              cách {busStopMeters} m
            </CommuteCell>
            <CommuteCell icon="directions_walk" value={`${commute.walk.min} phút`}>
              Đi bộ · {formatKm(commute.moto.km)}
            </CommuteCell>
          </div>
          <p className="text-small muted">
            Đi theo hướng {compassDirection(room, destination)}, khoảng {formatKm(commute.moto.km)}{" "}
            đường bộ đến {destination.n}.
          </p>
        </>
      )}
    </div>
  );
}

function CommuteCell({
  icon,
  value,
  children,
}: {
  icon: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.commuteCell}>
      <Icon name={icon} size={24} color="var(--color-accent)" />
      <div>
        <div className={styles.commuteValue}>{value}</div>
        <div className="text-small muted">{children}</div>
      </div>
    </div>
  );
}
