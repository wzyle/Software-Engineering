import { Chip } from "@/components/ui/Chip";
import type { TravelMode } from "../mapLogic";
import styles from "./MapDialogParts.module.css";

interface RouteModeSwitchProps {
  mode: TravelMode;
  offered: ReadonlyArray<{ mode: TravelMode; label: string }>;
  onChange: (mode: TravelMode) => void;
}

/** Which way the route on the map is drawn for. */
export function RouteModeSwitch({ mode, offered, onChange }: RouteModeSwitchProps) {
  return (
    <div role="group" aria-label="Phương tiện của tuyến đường" className={styles.modes}>
      {offered.map((item) => (
        <Chip
          key={item.mode}
          label={item.label}
          selected={item.mode === mode}
          onClick={() => onChange(item.mode)}
        />
      ))}
    </div>
  );
}
