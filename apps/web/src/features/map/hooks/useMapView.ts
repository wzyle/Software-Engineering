import type { Map as LeafletMapInstance } from "leaflet";
import { useCallback, useMemo, useState } from "react";

export interface MapView {
  /** Given to the map component once the Leaflet map exists. */
  attach: (map: LeafletMapInstance | null) => void;
  /** Changes when the user asks to fit the markers again. */
  refit: number;
  zoomIn: () => void;
  zoomOut: () => void;
  recenter: () => void;
}

/** The zoom buttons of a map dialog, which sit outside the map itself. */
export function useMapView(): MapView {
  const [map, setMap] = useState<LeafletMapInstance | null>(null);
  const [refit, setRefit] = useState(0);

  const zoomIn = useCallback(() => void map?.zoomIn(), [map]);
  const zoomOut = useCallback(() => void map?.zoomOut(), [map]);
  const recenter = useCallback(() => setRefit((count) => count + 1), []);

  return useMemo(
    () => ({ attach: setMap, refit, zoomIn, zoomOut, recenter }),
    [refit, zoomIn, zoomOut, recenter],
  );
}
