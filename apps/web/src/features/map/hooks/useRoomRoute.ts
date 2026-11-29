import { useCallback } from "react";
import { useResource } from "@/hooks/useResource";
import { readRoute, type RoomRouteResponse } from "@/services/searchApi";
import type { RouteState, TravelMode } from "../mapLogic";

export type RouteLoader = (
  roomId: string,
  to: { lat: number; lng: number },
  mode: TravelMode,
  signal: AbortSignal,
) => Promise<RoomRouteResponse>;

export interface RouteRequest {
  roomId: string;
  to: { lat: number; lng: number };
  mode: TravelMode;
}

/**
 * The route from one room to one destination. A null request asks nothing. `load` must be stable
 * between renders; tests pass their own.
 */
export function useRoomRoute(
  request: RouteRequest | null,
  load: RouteLoader = readRoute,
): { state: RouteState; retry: () => void } {
  const roomId = request?.roomId;
  const lat = request?.to.lat;
  const lng = request?.to.lng;
  const mode = request?.mode;

  const fetchRoute = useCallback(
    async (signal: AbortSignal) =>
      roomId === undefined || lat === undefined || lng === undefined || mode === undefined
        ? null
        : load(roomId, { lat, lng }, mode, signal),
    [roomId, lat, lng, mode, load],
  );
  const { resource, reload } = useResource(JSON.stringify([roomId, lat, lng, mode]), fetchRoute);

  if (!request) return { state: { status: "idle" }, retry: reload };
  if (resource.status !== "ready") return { state: { status: resource.status }, retry: reload };
  return {
    state: resource.data ? { status: "ready", route: resource.data } : { status: "loading" },
    retry: reload,
  };
}
