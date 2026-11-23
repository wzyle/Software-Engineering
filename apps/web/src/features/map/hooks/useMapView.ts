import { useCallback, useMemo, useState } from "react";
import type { Pt } from "../mapLayers";

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 8;
const ZOOM_STEP = 1.5;

export interface MapView {
  zoom: number;
  /** Manual center in km space; null means "fit the markers". */
  center: Pt | null;
  zoomIn: () => void;
  zoomOut: () => void;
  recenter: () => void;
  panTo: (center: Pt) => void;
}

/** Zoom and pan state for an SvgMap. */
export function useMapView(): MapView {
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState<Pt | null>(null);

  const zoomIn = useCallback(() => setZoom((z) => Math.min(MAX_ZOOM, z * ZOOM_STEP)), []);
  const zoomOut = useCallback(() => setZoom((z) => Math.max(MIN_ZOOM, z / ZOOM_STEP)), []);
  const recenter = useCallback(() => {
    setZoom(1);
    setCenter(null);
  }, []);

  return useMemo(
    () => ({ zoom, center, zoomIn, zoomOut, recenter, panTo: setCenter }),
    [zoom, center, zoomIn, zoomOut, recenter],
  );
}
