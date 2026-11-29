import { describe, expect, it } from "vitest";
import type { RoomRouteResponse } from "@/services/searchApi";
import {
  boundsOf,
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
      line: { points: route("routing").geometry, straight: false },
      message: null,
    });
  });

  it("marks the straight line of an estimate and says why", () => {
    const view = routeView({ status: "ready", route: route("estimate") });
    expect(view.line?.straight).toBe(true);
    expect(view.message).toBe(ROUTE_MESSAGES.straight);
  });

  it("keeps the markers and explains when the request fails or is still running", () => {
    expect(routeView({ status: "error" })).toEqual({ line: null, message: ROUTE_MESSAGES.error });
    expect(routeView({ status: "loading" }).message).toBe(ROUTE_MESSAGES.loading);
    expect(routeView({ status: "idle" })).toEqual({ line: null, message: null });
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
