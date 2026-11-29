import { useCallback } from "react";
import { roomService } from "@/services/roomService";
import { buildRoomDetails } from "@/lib/roomDetails";
import {
  ApiError,
  fromDestination,
  readSearch,
  toCommutes,
  toEvaluation,
  toRoom,
} from "@/services/searchApi";
import { useResource } from "./useResource";

export function useRooms() {
  return useResource("rooms", roomService.listRooms);
}

export function useRoomWithDetails(id: string, searchId: string | null) {
  const load = useCallback(async () => {
    try {
      const snapshot = searchId
        ? await readSearch(searchId).catch((error: unknown) => {
            if (error instanceof ApiError && error.status === 404) return null;
            throw error;
          })
        : null;
      const result = await roomService.getRoomDetails(id, snapshot?.searchId ?? null);
      if (!result) return { kind: "missing" } as const;
      const destinations = snapshot?.destinations.map(fromDestination) ?? [];
      return {
        kind: "available",
        room: toRoom(result.room),
        destinations,
        details: buildRoomDetails(result.room),
        evaluation: toEvaluation(result.evaluation),
        commutes: toCommutes(destinations, result.commutes),
      } as const;
    } catch (error) {
      if (error instanceof ApiError && error.status === 410) return { kind: "rented" } as const;
      throw error;
    }
  }, [id, searchId]);
  return useResource(`room-${id}-${searchId ?? ""}`, load);
}
