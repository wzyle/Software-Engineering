import type { RoomRouteResponse } from "@/services/searchApi";

/* Pure rules of the map and of the commute labels. No Leaflet and no React here. */

export type TravelMode = "motorbike" | "walking" | "metro";

export const TRAVEL_MODES: ReadonlyArray<{ mode: TravelMode; label: string }> = [
  { mode: "motorbike", label: "Xe máy" },
  { mode: "walking", label: "Đi bộ" },
  { mode: "metro", label: "Metro" },
];

/** The buttons of the mode switch: Metro only when the commute of this pair has a Metro trip. */
export function modesFor(commute: { metro: object | null } | null | undefined) {
  return TRAVEL_MODES.filter(({ mode }) => mode !== "metro" || Boolean(commute?.metro));
}

/** Metro stays chosen only where it is offered; elsewhere the motorbike route is shown. */
export function effectiveMode(
  chosen: TravelMode,
  offered: ReadonlyArray<{ mode: TravelMode }>,
): TravelMode {
  return offered.some(({ mode }) => mode === chosen) ? chosen : "motorbike";
}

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

/** routed: along roads; straight: no routed answer; walk and train: the legs of a Metro trip */
export type SegmentKind = "routed" | "straight" | "walk" | "train";

export interface RouteSegment {
  kind: SegmentKind;
  points: MapPoint[];
}

export interface RouteView {
  /** Empty: only the markers are drawn */
  segments: RouteSegment[];
  /** Boarding and alighting stations of a Metro trip, always labelled */
  stops: Array<{ label: string; point: MapPoint }>;
  message: string | null;
}

export const ROUTE_MESSAGES = {
  loading: "Đang tải tuyến đường…",
  error: "Chưa tải được tuyến đường. Bản đồ chỉ hiển thị vị trí.",
  straight: "Chưa lấy được tuyến đường thực. Đường nét đứt là đường thẳng (ước tính).",
  straightWalk: "Có đoạn đi bộ chưa lấy được tuyến thực, đang vẽ đường thẳng.",
} as const;

const onlyMessage = (message: string | null): RouteView => ({ segments: [], stops: [], message });

/** What the map draws and says for each state of the route request. */
export function routeView(state: RouteState): RouteView {
  if (state.status === "idle") return onlyMessage(null);
  if (state.status !== "ready") return onlyMessage(ROUTE_MESSAGES[state.status]);
  const { route } = state;

  if (route.legs) {
    const train = route.legs.find((leg) => leg.type === "train");
    const stop = (prefix: string, end: { name: string | null; lat: number; lng: number }) => ({
      label: `${prefix}: ${end.name}`,
      point: [end.lat, end.lng] as MapPoint,
    });
    // A routed walk follows streets; two points mean the straight fallback.
    const straightWalk = route.legs.some((leg) => leg.type === "walk" && leg.geometry.length <= 2);
    return {
      segments: route.legs.map((leg) => ({ kind: leg.type, points: leg.geometry })),
      stops: train ? [stop("Lên", train.from), stop("Xuống", train.to)] : [],
      message: straightWalk ? ROUTE_MESSAGES.straightWalk : null,
    };
  }

  const straight = route.source === "estimate";
  return {
    segments: [{ kind: straight ? "straight" : "routed", points: route.geometry }],
    stops: [],
    message: straight ? ROUTE_MESSAGES.straight : null,
  };
}

/** True when the line comes from the routing service, which then has to be credited. */
export const followsRoads = ({ kind, points }: RouteSegment) =>
  kind === "routed" || (kind === "walk" && points.length > 2);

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
