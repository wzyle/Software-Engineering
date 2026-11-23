import type { Place, Room } from "@/types/room";
import { useMapView } from "../hooks/useMapView";
import { SvgMap } from "./SvgMap";
import styles from "./MiniMap.module.css";

interface MiniMapProps {
  room: Room;
  destination: Place | null;
  height?: number;
  onOpen: () => void;
}

/** Small non-interactive map preview. Clicking it opens the large map. */
export function MiniMap({ room, destination, height = 260, onOpen }: MiniMapProps) {
  const view = useMapView();
  return (
    <button
      type="button"
      aria-label="Mở bản đồ lớn"
      className={styles.mini}
      style={{ height }}
      onClick={onOpen}
    >
      <SvgMap
        rooms={[room]}
        destination={destination}
        selectedId={room.id}
        showRoute={false}
        view={view}
        interactive={false}
      />
      <span className={styles.note}>Bản đồ minh họa</span>
    </button>
  );
}
