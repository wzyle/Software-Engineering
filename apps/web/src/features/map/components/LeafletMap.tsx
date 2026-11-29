import { divIcon, type Map as LeafletMapInstance } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import type { Place, Room } from "@/types/room";
import { boundsOf, TILE_ERROR_MESSAGE, type MapPoint, type RouteView } from "../mapLogic";
import styles from "./LeafletMap.module.css";

/* OpenStreetMap tile policy: this exact URL, visible attribution, a Referer, no bulk loading. */
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · ' +
  '<a href="https://www.openstreetmap.org/fixthemap">Báo lỗi bản đồ</a>';
const MAX_ZOOM = 19;

interface LeafletMapProps {
  rooms: readonly Room[];
  destinations: readonly Place[];
  selectedId: string;
  route: RouteView;
  /** false: a still preview without dragging, zooming or focusable markers */
  interactive: boolean;
  /** Changing it fits the markers again. */
  refit?: number;
  onReady?: (map: LeafletMapInstance | null) => void;
  onSelect?: (id: string) => void;
}

const roomIcon = (number: number, selected: boolean) =>
  divIcon({
    className: `${styles.pin} ${selected ? styles.selected : ""}`,
    html: String(number),
    iconSize: [30, 30],
  });

const destinationIcon = divIcon({
  className: styles.flag,
  html: '<span class="material-symbols-outlined" aria-hidden="true">flag</span>',
  iconSize: [32, 32],
});

/** Room for the legend at the bottom and the zoom buttons on the right of a dialog map. */
const DIALOG_PADDING = { paddingTopLeft: [40, 48], paddingBottomRight: [72, 96] } as const;
const PREVIEW_PADDING = { paddingTopLeft: [32, 32], paddingBottomRight: [32, 32] } as const;

/** Fits every marker, and the route once it arrives; follows changes of the container size. */
function FitBounds({
  points,
  refit,
  padding,
}: {
  points: MapPoint[];
  refit: number;
  padding: typeof DIALOG_PADDING | typeof PREVIEW_PADDING;
}) {
  const map = useMap();
  const key = JSON.stringify(boundsOf(points));

  useEffect(() => {
    const bounds = JSON.parse(key) as ReturnType<typeof boundsOf>;
    if (!bounds) return;
    map.fitBounds(bounds, {
      paddingTopLeft: [...padding.paddingTopLeft],
      paddingBottomRight: [...padding.paddingBottomRight],
      animate: false,
    });
  }, [map, key, refit, padding]);

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  return null;
}

/** OpenStreetMap map with numbered rooms, destination flags and one route. */
export function LeafletMap({
  rooms,
  destinations,
  selectedId,
  route,
  interactive,
  refit = 0,
  onReady,
  onSelect,
}: LeafletMapProps) {
  const [tilesFailed, setTilesFailed] = useState(false);
  const markers: MapPoint[] = [...rooms, ...destinations].map(({ lat, lng }) => [lat, lng]);
  const fitted = route.line ? [...markers, ...route.line.points] : markers;
  const message = tilesFailed ? TILE_ERROR_MESSAGE : route.message;

  return (
    <div className={styles.box}>
      <MapContainer
        ref={onReady}
        className={styles.map}
        bounds={boundsOf(markers) ?? undefined}
        zoomControl={false}
        dragging={interactive}
        scrollWheelZoom={interactive}
        doubleClickZoom={interactive}
        touchZoom={interactive}
        boxZoom={interactive}
        keyboard={interactive}
      >
        <TileLayer
          url={TILE_URL}
          attribution={TILE_ATTRIBUTION}
          maxZoom={MAX_ZOOM}
          referrerPolicy="strict-origin-when-cross-origin"
          eventHandlers={{
            tileerror: () => setTilesFailed(true),
            tileload: () => setTilesFailed(false),
          }}
        />
        {route.line && (
          <Polyline
            // A new key replaces the layer, so its dash pattern and credit follow the new route.
            key={route.line.straight ? "straight" : "routed"}
            positions={route.line.points}
            attribution={route.line.straight ? undefined : "Tuyến đường: OSRM"}
            interactive={false}
            pathOptions={{
              color: "#8f6200",
              weight: 5,
              opacity: 0.85,
              dashArray: route.line.straight ? "8 8" : undefined,
            }}
          />
        )}
        {destinations.map((destination) => (
          <Marker
            key={`${destination.n}-${interactive}`}
            position={[destination.lat, destination.lng]}
            icon={destinationIcon}
            title={`Điểm đến: ${destination.n}`}
            interactive={interactive}
            keyboard={interactive}
          />
        ))}
        {rooms.map((room, index) => (
          <Marker
            key={room.id}
            position={[room.lat, room.lng]}
            icon={roomIcon(index + 1, room.id === selectedId)}
            title={`Phòng ${index + 1}: ${room.name}`}
            interactive={interactive}
            keyboard={interactive}
            zIndexOffset={room.id === selectedId ? 1000 : 0}
            eventHandlers={onSelect ? { click: () => onSelect(room.id) } : {}}
          />
        ))}
        <FitBounds
          points={fitted}
          refit={refit}
          padding={interactive ? DIALOG_PADDING : PREVIEW_PADDING}
        />
      </MapContainer>
      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}
    </div>
  );
}
