import { Icon } from "@/components/ui/Icon";
import type { AmenityEntry } from "@/types/room";
import styles from "./RoomDetails.module.css";

/** Available amenities with their icon; missing ones are struck through and marked "không có". */
export function AmenitiesList({ amenities }: { amenities: readonly AmenityEntry[] }) {
  return (
    <ul className={styles.amenities}>
      {amenities.map((amenity) => (
        <li key={amenity.label} className={amenity.available ? "" : styles.missing}>
          <Icon
            name={amenity.available ? amenity.icon : "close"}
            color={amenity.available ? "var(--color-accent)" : "var(--color-text-muted)"}
          />
          {amenity.label}
          {!amenity.available && <span className="sr-only">(không có)</span>}
        </li>
      ))}
    </ul>
  );
}
