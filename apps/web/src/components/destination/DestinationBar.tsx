import { useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { PopMenu, PopMenuItem } from "@/components/ui/PopMenu";
import { usePopover } from "@/hooks/usePopover";
import { useToast } from "@/hooks/useToast";
import {
  addDestination,
  DESTINATIONS_FULL_MESSAGE,
  MAX_DESTINATIONS,
  PRIORITY_OPTIONS,
  toPriority,
  type DestinationChange,
  type TripDestination,
} from "@/lib/destinations";
import { rememberPlace } from "@/services/browserStores";
import type { Place } from "@/types/room";
import { DestinationDialog } from "./DestinationDialog";
import styles from "./DestinationBar.module.css";

interface DestinationBarProps {
  destinations: readonly TripDestination[];
  /** Quick choices of the menu; other places are found with the search dialog. */
  options: readonly Place[];
  onChange: (change: DestinationChange) => void;
  disabled?: boolean;
}

/** The destinations in use (at most 3), each with its priority and a remove button. */
export function DestinationBar({ destinations, options, onChange, disabled }: DestinationBarProps) {
  const { open, setOpen, ref } = usePopover<HTMLSpanElement>();
  const [searching, setSearching] = useState(false);
  const { notify } = useToast();

  const add = (place: Place) => {
    const result = addDestination(destinations, place);
    if (result.ok) onChange({ kind: "add", place });
    else if (result.reason === "full") notify(DESTINATIONS_FULL_MESSAGE);
    else notify("Địa điểm này đã có trong danh sách.");
  };

  const openMenu = () => {
    if (destinations.length >= MAX_DESTINATIONS) notify(DESTINATIONS_FULL_MESSAGE);
    else setOpen(!open);
  };

  return (
    <div className={styles.bar} aria-label="Điểm đến">
      {destinations.map((destination) => (
        <span key={destination.n} className={styles.item}>
          <span className={styles.name} title={destination.a}>
            {destination.n}
          </span>
          <select
            className={styles.priority}
            aria-label={`Mức ưu tiên của ${destination.n}`}
            value={destination.priority}
            disabled={disabled}
            onChange={(event) =>
              onChange({
                kind: "priority",
                name: destination.n,
                priority: toPriority(Number(event.target.value)),
              })
            }
          >
            {PRIORITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <IconButton
            icon="close"
            label={`Bỏ điểm đến ${destination.n}`}
            size={36}
            disabled={disabled}
            onClick={() => onChange({ kind: "remove", name: destination.n })}
          />
        </span>
      ))}
      <span ref={ref} className={styles.wrapper}>
        <Chip
          label={destinations.length ? "Thêm điểm đến" : "Đặt nơi đi học/đi làm"}
          icon={destinations.length ? "add_location" : "school"}
          disabled={disabled}
          onClick={openMenu}
        />
        {open && (
          <PopMenu role="menu">
            <PopMenuItem
              role="menuitem"
              icon="search"
              onSelect={() => {
                setSearching(true);
                setOpen(false);
              }}
            >
              Tìm địa điểm khác
            </PopMenuItem>
            {options
              .filter((place) => !destinations.some((item) => item.n === place.n))
              .map((place) => (
                <PopMenuItem
                  key={place.n}
                  role="menuitem"
                  icon="location_on"
                  onSelect={() => {
                    rememberPlace(place);
                    add(place);
                    setOpen(false);
                  }}
                >
                  {place.n}
                </PopMenuItem>
              ))}
          </PopMenu>
        )}
      </span>
      {destinations.length > 0 && (
        <span className="text-caption muted">
          {destinations.length}/{MAX_DESTINATIONS} điểm đến
        </span>
      )}
      <DestinationDialog
        open={searching}
        onClose={() => setSearching(false)}
        onConfirm={(place) => {
          add(place);
          setSearching(false);
        }}
      />
    </div>
  );
}
