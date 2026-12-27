import { cleanup, render } from "@testing-library/react";
import type { Map as LeafletMapInstance } from "leaflet";
import { afterEach, expect, it, vi } from "vitest";
import { LeafletMap } from "./LeafletMap";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("closing the map during a zoom does not throw (HM-61)", () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.useFakeTimers();
  let map: LeafletMapInstance | null = null;
  const { unmount } = render(
    <LeafletMap
      rooms={[]}
      destinations={[{ n: "A", a: "A", lat: 10.77, lng: 106.7 }]}
      selectedId=""
      route={{ segments: [], stops: [], message: null }}
      interactive
      onReady={(instance) => (map = instance ?? map)}
    />,
  );
  // jsdom has no CSS transitions, so start the animation step Leaflet would run.
  const zooming = map as unknown as {
    getCenter: () => unknown;
    _animateZoom: (center: unknown, zoom: number, start: boolean) => void;
  };
  zooming._animateZoom(zooming.getCenter(), 12, true);
  unmount();

  expect(() => vi.runAllTimers()).not.toThrow();
});
