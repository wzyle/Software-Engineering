// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RoomRouteResponse } from "@/services/searchApi";
import { useRoomRoute, type RouteLoader, type RouteRequest } from "./useRoomRoute";

afterEach(cleanup);

const answer = (minutes: number): RoomRouteResponse => ({
  distanceKm: 6,
  minutes,
  source: "routing",
  geometry: [
    [10.77, 106.66],
    [10.78, 106.67],
  ],
});

const request: RouteRequest = {
  roomId: "room-1",
  to: { lat: 10.7721, lng: 106.6604 },
  mode: "motorbike",
};

describe("useRoomRoute", () => {
  it("asks nothing without a destination", () => {
    const load = vi.fn<RouteLoader>();
    const { result } = renderHook(() => useRoomRoute(null, load));
    expect(result.current.state).toEqual({ status: "idle" });
    expect(load).not.toHaveBeenCalled();
  });

  it("goes from loading to the route of the room, destination and mode", async () => {
    const load = vi.fn<RouteLoader>().mockResolvedValue(answer(15));
    const { result } = renderHook(() => useRoomRoute(request, load));
    expect(result.current.state).toEqual({ status: "loading" });
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(result.current.state).toEqual({ status: "ready", route: answer(15) });
    expect(load).toHaveBeenCalledWith("room-1", request.to, "motorbike", expect.any(AbortSignal));
  });

  it("does not ask again on a re-render, and asks again when the mode changes", async () => {
    const load = vi.fn<RouteLoader>(async (_id, _to, mode) => answer(mode === "walking" ? 75 : 15));
    const { result, rerender } = renderHook(
      (props: RouteRequest) => useRoomRoute({ ...props, to: { ...props.to } }, load),
      { initialProps: request },
    );
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    rerender(request);
    expect(load).toHaveBeenCalledTimes(1);

    rerender({ ...request, mode: "walking" });
    // the old line is not shown as the new mode
    expect(result.current.state).toEqual({ status: "loading" });
    await waitFor(() => expect(result.current.state).toMatchObject({ route: { minutes: 75 } }));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("ignores a late answer for a destination that is no longer shown", async () => {
    let finishFirst: (value: RoomRouteResponse) => void = () => {};
    const load = vi
      .fn<RouteLoader>()
      .mockImplementationOnce(() => new Promise((resolve) => (finishFirst = resolve)))
      .mockResolvedValue(answer(20));
    const { result, rerender } = renderHook((props: RouteRequest) => useRoomRoute(props, load), {
      initialProps: request,
    });
    rerender({ ...request, to: { lat: 10.87, lng: 106.8 } });
    await waitFor(() => expect(result.current.state).toMatchObject({ route: { minutes: 20 } }));
    await act(async () => finishFirst(answer(99)));
    expect(result.current.state).toMatchObject({ route: { minutes: 20 } });
    expect(load.mock.calls[0]?.[3].aborted).toBe(true);
  });

  it("reports a failed request and can try again", async () => {
    const load = vi
      .fn<RouteLoader>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(answer(15));
    const { result } = renderHook(() => useRoomRoute(request, load));
    await waitFor(() => expect(result.current.state).toEqual({ status: "error" }));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
  });
});
