import { divIcon } from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "../../../../api/src/domain/room";
import { Button } from "@/components/ui/Button";
import styles from "./ListingForm.module.css";

const center = { lat: 10.776, lng: 106.7 };
const icon = divIcon({ className: styles.pin, iconSize: [18, 18], iconAnchor: [9, 9] });

interface Props {
  location: LatLng | null;
  onPick: (point: LatLng) => void;
  disabled: boolean;
}

function PickPin({ onPick, disabled }: Pick<Props, "onPick" | "disabled">) {
  useMapEvents({
    click: ({ latlng }) => {
      if (!disabled) onPick({ lat: latlng.lat, lng: latlng.wrap().lng });
    },
  });
  return null;
}

function UseMapCenter({ onPick, disabled }: Pick<Props, "onPick" | "disabled">) {
  const map = useMap();
  return (
    <div className={styles.pinControl}>
      <Button
        data-test="listing-pin-center"
        variant="secondary"
        disabled={disabled}
        onClick={() => {
          const { lat, lng } = map.getCenter().wrap();
          onPick({ lat, lng });
        }}
      >
        Ghim ở tâm bản đồ
      </Button>
    </div>
  );
}

export function ListingPinMap({ location, onPick, disabled }: Props) {
  return (
    <div aria-label="Bản đồ vị trí phòng" role="region">
      <MapContainer
        center={location ?? center}
        zoom={location ? 16 : 13}
        scrollWheelZoom={false}
        className={styles.map}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <PickPin onPick={onPick} disabled={disabled} />
        <UseMapCenter onPick={onPick} disabled={disabled} />
        {location && <Marker position={location} icon={icon} title="Vị trí phòng" />}
      </MapContainer>
    </div>
  );
}
