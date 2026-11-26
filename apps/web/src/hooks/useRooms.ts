import { useCallback } from "react";
import { roomService } from "@/services/roomService";
import { buildRoomDetails } from "@/lib/roomDetails";
import {
  ApiError,
  fromDestination,
  readSearch,
  toCommute,
  toEvaluation,
  toRoom,
} from "@/services/searchApi";
import { useResource } from "./useResource";

export function useRooms() {
  return useResource("rooms", roomService.listRooms);
}

export function useSavedRoomIds() {
  return useResource("saved-room-ids", roomService.listSavedRoomIds).resource;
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
      const room = toRoom(result.room);
      return {
        kind: "available",
        room,
        destination: snapshot?.destinations[0] ? fromDestination(snapshot.destinations[0]) : null,
        details: buildRoomDetails(room, result.room.updatedAt, result.room.source),
        evaluation: toEvaluation(result.evaluation),
        commute: toCommute(result.commutes?.[0]),
      } as const;
    } catch (error) {
      if (error instanceof ApiError && error.status === 410) return { kind: "rented" } as const;
      throw error;
    }
  }, [id, searchId]);
  return useResource(`room-${id}-${searchId ?? ""}`, load);
}
