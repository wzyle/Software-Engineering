import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NearbySection } from "./NearbySection";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("retries without leaving the page and links the nearest place to OpenStreetMap", async () => {
  const fetchFn = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({
        radiusMeters: 1000,
        items: [{ id: "node/1", category: "food", name: "Bún bò", distanceMeters: 125 }],
      }),
    );
  vi.stubGlobal("fetch", fetchFn);
  render(<NearbySection roomId="r1" />);
  fireEvent.click(await screen.findByText("Thử lại"));
  expect((await screen.findByText("Bún bò")).getAttribute("href")).toBe(
    "https://www.openstreetmap.org/node/1",
  );
  expect(screen.getByText("125 m")).toBeTruthy();
  expect(screen.getAllByText("Chưa có dữ liệu")).toHaveLength(2);
  expect(fetchFn.mock.calls[0][0]).toBe("/api/v1/rooms/r1/nearby");
});

it("removes the previous room's places when the room changes and distinguishes empty results from errors", async () => {
  const fetchFn = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        radiusMeters: 1000,
        items: [{ id: "way/1", category: "gym", name: "Gym A", distanceMeters: 90 }],
      }),
    )
    .mockResolvedValueOnce(Response.json({ radiusMeters: 1000, items: [] }));
  vi.stubGlobal("fetch", fetchFn);
  const { rerender } = render(<NearbySection roomId="r1" />);
  await screen.findByText("Gym A");
  rerender(<NearbySection roomId="r2" />);
  expect(screen.queryByText("Gym A")).toBeNull();
  expect(await screen.findAllByText("Chưa có dữ liệu")).toHaveLength(3);
  expect(screen.queryByText("Thử lại")).toBeNull();
  expect(fetchFn.mock.calls[1][0]).toBe("/api/v1/rooms/r2/nearby");
});

it("offers a retry when the upstream response has the wrong shape", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ room: {} })));
  render(<NearbySection roomId="r1" />);
  expect(await screen.findByRole("button", { name: "Thử lại" })).toBeTruthy();
  expect(screen.queryByText("Chưa có dữ liệu")).toBeNull();
});

it("shows the bus stop tag only when the API reports a close stop", async () => {
  const stop = { id: "node/9", category: "bus_stop", name: "Trạm xe buýt", distanceMeters: 120 };
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ radiusMeters: 1000, items: [stop] }))
      .mockResolvedValueOnce(Response.json({ radiusMeters: 1000, items: [] })),
  );
  const { rerender } = render(<NearbySection roomId="r1" />);
  expect(await screen.findByText(/Gần trạm xe buýt · 120 m/)).toBeTruthy();
  rerender(<NearbySection roomId="r2" />);
  await screen.findAllByText("Chưa có dữ liệu");
  expect(screen.queryByText(/Gần trạm xe buýt/)).toBeNull();
});
