import { Chip } from "@/components/ui/Chip";
import { TRAVEL_MODES, type TravelMode } from "../mapLogic";
import styles from "./MapDialogParts.module.css";

interface RouteModeSwitchProps {
  mode: TravelMode;
  onChange: (mode: TravelMode) => void;
}

/** Which way the route on the map is drawn for. */
export function RouteModeSwitch({ mode, onChange }: RouteModeSwitchProps) {
  return (
    <div role="group" aria-label="Phương tiện của tuyến đường" className={styles.modes}>
      {TRAVEL_MODES.map((item) => (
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
