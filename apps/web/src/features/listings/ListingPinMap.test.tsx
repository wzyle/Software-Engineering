// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ListingPinMap } from "./ListingPinMap";

type Point = { lat: number; lng: number };
const point = (lat: number, lng: number, wrapped = lng) => ({
  lat,
  lng,
  wrap: () => ({ lat, lng: wrapped }),
});
const leaflet = vi.hoisted(() => ({
  click: (() => {}) as (event: { latlng: unknown }) => void,
}));

// Leaflet needs a real layout: the map is replaced by its props and its click handler.
vi.mock("react-leaflet", () => ({
  MapContainer: ({
    center,
    zoom,
    children,
  }: {
    center: Point;
    zoom: number;
    children: ReactNode;
  }) => (
    <div data-testid="map" data-center={`${center.lat},${center.lng}`} data-zoom={zoom}>
      {children}
    </div>
  ),
  TileLayer: () => null,
  Marker: ({ position, title }: { position: Point; title: string }) => (
    <span role="img" aria-label={title}>{`${position.lat},${position.lng}`}</span>
  ),
  useMap: () => ({ getCenter: () => point(10.8, 466.7, 106.7) }),
  useMapEvents: (handlers: { click: (event: { latlng: unknown }) => void }) => {
    leaflet.click = handlers.click;
  },
}));

afterEach(cleanup);

describe("ListingPinMap", () => {
  it("opens on the city without a marker when nothing is pinned", () => {
    render(<ListingPinMap location={null} onPick={vi.fn()} disabled={false} />);
    expect(screen.getByRole("region", { name: "Bản đồ vị trí phòng" })).toBeTruthy();
    expect(screen.getByTestId("map").dataset).toMatchObject({ center: "10.776,106.7", zoom: "13" });
    expect(screen.queryByRole("img", { name: "Vị trí phòng" })).toBeNull();
  });

  it("opens closer on an existing pin", () => {
    const location = { lat: 10.75, lng: 106.65 };
    render(<ListingPinMap location={location} onPick={vi.fn()} disabled={false} />);
    expect(screen.getByTestId("map").dataset).toMatchObject({ center: "10.75,106.65", zoom: "16" });
    expect(screen.getByRole("img", { name: "Vị trí phòng" }).textContent).toBe("10.75,106.65");
  });

  it("pins the clicked point with a longitude inside the normal range", () => {
    const onPick = vi.fn();
    render(<ListingPinMap location={null} onPick={onPick} disabled={false} />);
    leaflet.click({ latlng: point(10.77, 466.66, 106.66) });
    expect(onPick).toHaveBeenCalledWith({ lat: 10.77, lng: 106.66 });
  });

  it("pins the centre of the map from the button", () => {
    const onPick = vi.fn();
    render(<ListingPinMap location={null} onPick={onPick} disabled={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Ghim ở tâm bản đồ" }));
    expect(onPick).toHaveBeenCalledWith({ lat: 10.8, lng: 106.7 });
  });

  it("ignores clicks while the form is being sent", () => {
    const onPick = vi.fn();
    render(<ListingPinMap location={null} onPick={onPick} disabled />);
    leaflet.click({ latlng: point(10.77, 106.66) });
    const button = screen.getByRole("button", { name: "Ghim ở tâm bản đồ" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(onPick).not.toHaveBeenCalled();
  });
});
