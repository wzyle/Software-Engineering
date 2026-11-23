import { useCallback } from "react";
import { roomService } from "@/services";
import type { Room, RoomDetails } from "@/types/room";
import { useResource, type Resource } from "./useResource";

const loadRooms = () => roomService.listRooms();
const loadSavedIds = () => roomService.listSavedRoomIds();

export function useRooms(): { resource: Resource<Room[]>; reload: () => void } {
  return useResource("rooms", loadRooms);
}

export function useSavedRoomIds(): Resource<number[]> {
  return useResource("saved-room-ids", loadSavedIds).resource;
}

/** Loads one room plus its extended listing details. `data` is null when the room does not exist. */
export function useRoomWithDetails(
  id: number,
): Resource<{ room: Room; details: RoomDetails } | null> {
  const load = useCallback(async () => {
    const room = await roomService.getRoomById(id);
    if (!room) return null;
    return { room, details: await roomService.getRoomDetails(room) };
  }, [id]);
  return useResource(`room-${id}`, load).resource;
}
