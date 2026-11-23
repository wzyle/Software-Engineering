import {
  CANALS,
  DISTRICT_SHAPES,
  LANDMARKS,
  METRO_LINE,
  PARKS,
  RIVER,
  ROAD_SHAPES,
  type LatLngTuple,
} from "@/data/mapGeo";

export interface Pt {
  x: number;
  y: number;
}

const LAT0 = 10.8;
const LNG0 = 106.7;
const KM_PER_DEG_LNG = 111.32 * Math.cos((LAT0 * Math.PI) / 180);
const KM_PER_DEG_LAT = 110.57;

/** Projects lat/lng to flat km coordinates (north is up, so y is negated). */
export function project(point: { lat: number; lng: number }): Pt {
  return {
    x: (point.lng - LNG0) * KM_PER_DEG_LNG,
    y: -(point.lat - LAT0) * KM_PER_DEG_LAT,
  };
}

const projectTuple = ([lat, lng]: LatLngTuple): Pt => project({ lat, lng });

/** Catmull-Rom style smooth SVG path through the points. */
function smooth(points: readonly Pt[]): string {
  const first = points[0];
  if (!first) return "";
  let d = `M${first.x} ${first.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    if (!p1 || !p2) continue;
    const p0 = points[i - 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    d += `C${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`;
  }
  return d;
}

const line = (tuples: readonly LatLngTuple[]) => smooth(tuples.map(projectTuple));
const polygon = (tuples: readonly LatLngTuple[]) =>
  tuples
    .map(projectTuple)
    .map((p) => `${p.x},${p.y}`)
    .join(" ");

const metroPoints = METRO_LINE.map((station) => ({
  name: station.name,
  ...projectTuple(station.at),
}));

/** Pre-computed SVG geometry for the illustrative map. */
export const MAP_LAYERS = {
  river: line(RIVER),
  canals: CANALS.map(line),
  districts: DISTRICT_SHAPES.map((d) => ({
    name: d.name,
    fill: d.fill,
    points: polygon(d.polygon),
    label: projectTuple(d.label),
  })),
  roads: ROAD_SHAPES.map((r) => ({ name: r.name, d: line(r.path) })),
  parks: PARKS.map((p) => ({ name: p.name, ...projectTuple(p.at) })),
  metroStations: metroPoints,
  metroPath: smooth(metroPoints),
  landmarks: LANDMARKS.map((l) => ({ name: l.name, height: l.height, ...projectTuple(l.at) })),
};
