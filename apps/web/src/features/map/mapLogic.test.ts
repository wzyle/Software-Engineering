import { describe, expect, it } from "vitest";
import type { RoomRouteResponse } from "@/services/searchApi";
import {
  boundsOf,
  effectiveMode,
  followsRoads,
  modesFor,
  ESTIMATE_LABEL,
  estimateLabel,
  primaryDestination,
  ROUTE_MESSAGES,
  routeView,
  type MapBounds,
} from "./mapLogic";

const contains = ([[south, west], [north, east]]: MapBounds, [lat, lng]: [number, number]) =>
  lat >= south && lat <= north && lng >= west && lng <= east;

describe("map bounds", () => {
  it("has no bounds without a point", () => {
    expect(boundsOf([])).toBeNull();
  });

  it("covers every marker", () => {
    const points: Array<[number, number]> = [
      [10.77, 106.66],
      [10.87, 106.8],
      [10.75, 106.7],
    ];
    const bounds = boundsOf(points) as MapBounds;
    expect(points.every((point) => contains(bounds, point))).toBe(true);
    expect(bounds[0]).toEqual([expect.closeTo(10.75), expect.closeTo(106.66)]);
    expect(bounds[1]).toEqual([expect.closeTo(10.87), expect.closeTo(106.8)]);
  });

  it("keeps a few streets around a single point", () => {
    const [[south, west], [north, east]] = boundsOf([[10.77, 106.66]]) as MapBounds;
    expect(north - south).toBeCloseTo(0.006);
    expect(east - west).toBeCloseTo(0.006);
  });
});

describe("estimate labels", () => {
  it("labels an estimate and says nothing about a routed value", () => {
    expect(estimateLabel(true)).toBe(ESTIMATE_LABEL);
    expect(estimateLabel(false)).toBe("");
  });
});

const route = (source: RoomRouteResponse["source"]): RoomRouteResponse => ({
  distanceKm: 6,
  minutes: 15,
  source,
  geometry: [
    [10.77, 106.66],
    [10.775, 106.665],
    [10.78, 106.67],
  ],
});

describe("what the map shows for a route request", () => {
  it("draws a routed line without a message", () => {
    expect(routeView({ status: "ready", route: route("routing") })).toEqual({
      segments: [{ kind: "routed", points: route("routing").geometry }],
      stops: [],
      message: null,
    });
  });

  it("marks the straight line of an estimate and says why", () => {
    const view = routeView({ status: "ready", route: route("estimate") });
    expect(view.segments.map((segment) => segment.kind)).toEqual(["straight"]);
    expect(view.message).toBe(ROUTE_MESSAGES.straight);
  });

  it("keeps the markers and explains when the request fails or is still running", () => {
    expect(routeView({ status: "error" })).toEqual({
      segments: [],
      stops: [],
      message: ROUTE_MESSAGES.error,
    });
    expect(routeView({ status: "loading" }).message).toBe(ROUTE_MESSAGES.loading);
    expect(routeView({ status: "idle" })).toEqual({ segments: [], stops: [], message: null });
  });
});

describe("the Metro button", () => {
  const withMetro = { metro: { min: 24, station: "Thủ Đức" } };
  const names = (commute: Parameters<typeof modesFor>[0]) =>
    modesFor(commute).map(({ mode }) => mode);

  it("is offered only when the commute has a Metro trip", () => {
    expect(names(withMetro)).toEqual(["motorbike", "walking", "metro"]);
    expect(names({ metro: null })).toEqual(["motorbike", "walking"]);
    expect(names(null)).toEqual(["motorbike", "walking"]);
  });

  it("falls back to the motorbike where Metro is not offered", () => {
    expect(effectiveMode("metro", modesFor(withMetro))).toBe("metro");
    expect(effectiveMode("metro", modesFor({ metro: null }))).toBe("motorbike");
    expect(effectiveMode("walking", modesFor(null))).toBe("walking");
  });
});

describe("a Metro trip on the map", () => {
  const end = (name: string | null, lat: number) => ({ name, lat, lng: 106.7 });
  const trip = (walkPoints: number): RoomRouteResponse => {
    const walk = Array.from({ length: walkPoints }, (_, i): [number, number] => [10.8 + i, 106.7]);
    return {
      distanceKm: 4.3,
      minutes: 24,
      source: "estimate",
      geometry: walk,
      legs: [
        { type: "walk", from: end("Phòng", 1), to: end("Ga A", 2), minutes: 14, geometry: walk },
        { type: "train", from: end("Ga A", 2), to: end("Ga B", 3), minutes: 10, geometry: walk },
        { type: "walk", from: end("Ga B", 3), to: end(null, 4), minutes: 0, geometry: walk },
      ],
    };
  };

  it("draws walk, train, walk and names the two stations", () => {
    const view = routeView({ status: "ready", route: trip(5) });
    expect(view.segments.map((segment) => segment.kind)).toEqual(["walk", "train", "walk"]);
    expect(view.stops.map((stop) => stop.label)).toEqual(["Lên: Ga A", "Xuống: Ga B"]);
    expect(view.message).toBeNull();
    expect(view.segments.map(followsRoads)).toEqual([true, false, true]);
  });

  it("says when a walk is only a straight line", () => {
    const view = routeView({ status: "ready", route: trip(2) });
    expect(view.message).toBe(ROUTE_MESSAGES.straightWalk);
    expect(view.segments.some(followsRoads)).toBe(false);
  });
});

describe("primary destination", () => {
  it("takes the highest priority, the first one on a tie", () => {
    const list = [
      { n: "a", priority: 1 },
      { n: "b", priority: 3 },
      { n: "c", priority: 3 },
    ];
    expect(primaryDestination(list)?.n).toBe("b");
    expect(primaryDestination([])).toBeNull();
  });
});
