import { ROOMS, SAVED_ROOM_IDS } from "@/data/rooms";
import { buildRoomDetails } from "@/lib/roomDetails";
import type { Room, RoomDetails } from "@/types/room";

/** Everything the UI needs from the rooms backend. Implement over HTTP to go live. */
export interface RoomService {
  listRooms(): Promise<Room[]>;
  getRoomById(id: number): Promise<Room | null>;
  getRoomDetails(room: Room): Promise<RoomDetails>;
  listSavedRoomIds(): Promise<number[]>;
}

const MOCK_LATENCY_MS = 700;

function respond<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), MOCK_LATENCY_MS);
  });
}

export const mockRoomService: RoomService = {
  listRooms: () => respond([...ROOMS]),
  getRoomById: (id) => respond(ROOMS.find((room) => room.id === id) ?? null),
  getRoomDetails: (room) => respond(buildRoomDetails(room)),
  listSavedRoomIds: () => respond([...SAVED_ROOM_IDS]),
};
