import { isRoomId, roomId } from "@/lib/roomId";
import {
  ApiError,
  BROWSE_BUDGET,
  createSearch,
  readRoom,
  toRoom,
  type RoomDetailsResponse,
} from "./searchApi";

// The PA4 guest demo has no account-backed saved listings.
const SAVED_ROOM_IDS = [1, 3, 2, 7, 10, 4].map(roomId);

export const roomService = {
  async listRooms(signal: AbortSignal) {
    const result = await createSearch({ budget: BROWSE_BUDGET }, signal);
    return result.results.map(({ room }) => toRoom(room));
  },
  listSavedRoomIds: async () => [...SAVED_ROOM_IDS],
  async getRoomDetails(id: string, searchId: string | null): Promise<RoomDetailsResponse | null> {
    if (!isRoomId(id)) return null;
    try {
      return await readRoom(id, searchId);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 410)) {
        // An old search link can outlive its saved context. Try the room without that context.
        if (searchId && error.status === 404) return roomService.getRoomDetails(id, null);
        if (error.status === 410) throw error;
        return null;
      }
      throw error;
    }
  },
};
