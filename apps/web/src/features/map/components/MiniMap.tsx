import type { Place, Room } from "@/types/room";
import { useRoomRoute } from "../hooks/useRoomRoute";
import { routeView } from "../mapLogic";
import { LeafletMap } from "./LeafletMap";
import styles from "./MiniMap.module.css";

interface MiniMapProps {
  room: Room;
  destination: Place | null;
  height?: number;
  onOpen: () => void;
}

/** Small non-interactive map preview with the motorbike route. Clicking it opens the large map. */
export function MiniMap({ room, destination, height = 260, onOpen }: MiniMapProps) {
  const { state } = useRoomRoute(
    destination ? { roomId: room.id, to: destination, mode: "motorbike" } : null,
  );
  return (
    <div className={styles.mini} style={{ height }}>
      <LeafletMap
        rooms={[room]}
        destinations={destination ? [destination] : []}
        selectedId={room.id}
        route={routeView(state)}
        interactive={false}
      />
      {/* Covers the map but not the attribution links, which stay clickable. */}
      <button type="button" aria-label="Mở bản đồ lớn" className={styles.open} onClick={onOpen} />
    </div>
  );
}
