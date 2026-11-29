import { useState } from "react";
import { CircleMarker, Polyline, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { METRO_LINE } from "@/data/metro";
import type { MapPoint, RouteView } from "../mapLogic";

/** Unlike any road, water or route colour of the map. */
export const METRO_COLOR = "#c2185b";

/** From this zoom on the station names no longer cover each other, so they stay visible. */
const NAMES_FROM_ZOOM = 14;

const LINE: MapPoint[] = METRO_LINE.map(({ lat, lng }) => [lat, lng]);
const same = (a: MapPoint, lat: number, lng: number) => a[0] === lat && a[1] === lng;

interface MetroLineProps {
  /** Station names: always when zoomed in, on hover otherwise. false for the small preview. */
  labelled: boolean;
  /** Stations that the route labels itself */
  hidden: MapPoint[];
}

/** Metro line 1 with its 14 stations. */
export function MetroLine({ labelled, hidden }: MetroLineProps) {
  const map = useMap();
  // The map already has its view here, which may need no zoom event at all.
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const permanent = zoom >= NAMES_FROM_ZOOM;

  return (
    <>
      <Polyline
        positions={LINE}
        interactive={false}
        pathOptions={{ color: METRO_COLOR, weight: 3, opacity: 0.7 }}
      />
      {METRO_LINE.map((station) => (
        <CircleMarker
          key={`${station.id}-${labelled}`}
          center={[station.lat, station.lng]}
          radius={labelled ? 5 : 3}
          interactive={labelled}
          bubblingMouseEvents={false}
          pathOptions={{ color: METRO_COLOR, weight: 2, fillColor: "#fff", fillOpacity: 1 }}
        >
          {labelled && !hidden.some((point) => same(point, station.lat, station.lng)) && (
            <Tooltip key={String(permanent)} permanent={permanent} direction="right">
              {station.name}
            </Tooltip>
          )}
        </CircleMarker>
      ))}
    </>
  );
}

/** The boarding and alighting stations of the Metro trip, with their names. */
export function MetroStops({ stops }: { stops: RouteView["stops"] }) {
  return stops.map((stop) => (
    <CircleMarker
      key={stop.label}
      center={stop.point}
      radius={8}
      interactive={false}
      pathOptions={{ color: "#fff", weight: 3, fillColor: METRO_COLOR, fillOpacity: 1 }}
    >
      <Tooltip permanent direction="top" offset={[0, -8]}>
        {stop.label}
      </Tooltip>
    </CircleMarker>
  ));
}
