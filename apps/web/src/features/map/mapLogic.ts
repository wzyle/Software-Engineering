import type { RoomRouteResponse } from "@/services/searchApi";

/* Pure rules of the map and of the commute labels. No Leaflet and no React here. */

export type TravelMode = "motorbike" | "walking";

export const TRAVEL_MODES: ReadonlyArray<{ mode: TravelMode; label: string }> = [
  { mode: "motorbike", label: "Xe máy" },
  { mode: "walking", label: "Đi bộ" },
];

/** [lat, lng] */
export type MapPoint = [number, number];
export type MapBounds = [southWest: MapPoint, northEast: MapPoint];

/** Half the size of the smallest area shown, so that one marker is not zoomed in to a wall. */
const MIN_HALF_SPAN_DEG = 0.003;

/** The smallest box around every point, never smaller than a few streets. Null without points. */
export function boundsOf(points: readonly MapPoint[]): MapBounds | null {
  if (points.length === 0) return null;
  const axis = (index: 0 | 1): [number, number] => {
    const values = points.map((point) => point[index]);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const middle = (low + high) / 2;
    const half = Math.max((high - low) / 2, MIN_HALF_SPAN_DEG);
    // min and max keep a marker on the edge inside, whatever the floating point rounding
    return [Math.min(low, middle - half), Math.max(high, middle + half)];
  };
  const [south, north] = axis(0);
  const [west, east] = axis(1);
  return [
    [south, west],
    [north, east],
  ];
}

export const ESTIMATE_LABEL = "ước tính";

/** A routed value carries no label; an estimate says so. */
export const estimateLabel = (estimated: boolean): string => (estimated ? ESTIMATE_LABEL : "");

export type RouteState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; route: RoomRouteResponse };

export interface RouteView {
  /** null: only the markers are drawn */
  line: { points: MapPoint[]; straight: boolean } | null;
  message: string | null;
}

export const ROUTE_MESSAGES = {
  loading: "Đang tải tuyến đường…",
  error: "Chưa tải được tuyến đường. Bản đồ chỉ hiển thị vị trí.",
  straight: "Chưa lấy được tuyến đường thực. Đường nét đứt là đường thẳng (ước tính).",
} as const;

/** What the map draws and says for each state of the route request. */
export function routeView(state: RouteState): RouteView {
  if (state.status === "idle") return { line: null, message: null };
  if (state.status !== "ready") return { line: null, message: ROUTE_MESSAGES[state.status] };
  const straight = state.route.source === "estimate";
  return {
    line: { points: state.route.geometry, straight },
    message: straight ? ROUTE_MESSAGES.straight : null,
  };
}

export const TILE_ERROR_MESSAGE =
  "Chưa tải được ảnh nền bản đồ. Vị trí và tuyến đường vẫn được hiển thị.";

/** The destination a map draws the route to: the one with the highest priority, else the first. */
export function primaryDestination<T extends { priority: number }>(
  destinations: readonly T[],
): T | null {
  return destinations.reduce<T | null>(
    (best, item) => (!best || item.priority > best.priority ? item : best),
    null,
  );
}
