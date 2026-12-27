import { useId, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import type { Place } from "@/types/room";
import type { MapView } from "../hooks/useMapView";
import styles from "./MapDialogShell.module.css";

interface MapDialogShellProps {
  title: string;
  destination: Place | null;
  view: MapView;
  /** The LeafletMap element. */
  map: ReactNode;
  legend: ReactNode;
  /** Scrollable column on the right. */
  list: ReactNode;
  /** Buttons pinned under the list. */
  footer: ReactNode;
  /** Set to false while a nested dialog is open so Escape only closes the top-most one. */
  closeOnEscape: boolean;
  onClose: () => void;
}

/** Full-screen dialog frame: header, map with zoom controls and legend, and a side column. */
export function MapDialogShell({
  title,
  destination,
  view,
  map,
  legend,
  list,
  footer,
  closeOnEscape,
  onClose,
}: MapDialogShellProps) {
  const titleId = useId();
  useEscapeKey(closeOnEscape, onClose);

  return (
    <div
      role="presentation"
      className={styles.overlay}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={styles.dialog}
        data-test="map-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className={styles.head}>
          <div className={styles.headText}>
            <h2 id={titleId} className="text-h3">
              {title}
            </h2>
            <div className={`text-small muted ellipsis ${styles.dest}`}>
              {destination ? (
                <>
                  <Icon name="flag" size={16} color="var(--color-accent)" />
                  Điểm đến: {destination.n} · {destination.a}
                </>
              ) : (
                "Chưa đặt điểm đến"
              )}
            </div>
          </div>
          <IconButton data-test="map-close" icon="close" label="Đóng bản đồ" onClick={onClose} />
        </div>
        <div className={styles.body}>
          <div className={styles.map}>
            {map}
            <div className={styles.controls}>
              <IconButton
                icon="add"
                label="Phóng to"
                variant="surface"
                size={40}
                onClick={view.zoomIn}
              />
              <IconButton
                icon="remove"
                label="Thu nhỏ"
                variant="surface"
                size={40}
                onClick={view.zoomOut}
              />
              <IconButton
                icon="my_location"
                label="Căn giữa lại"
                variant="surface"
                size={40}
                onClick={view.recenter}
              />
            </div>
            <div className={styles.legend}>{legend}</div>
          </div>
          <div className={styles.side}>
            <div className={styles.list}>{list}</div>
            <div className={styles.foot}>{footer}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
