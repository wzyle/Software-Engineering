import { isRoomId } from "@/lib/roomId";
import {
  ApiError,
  BROWSE_BUDGET,
  createSearch,
  readRoom,
  readSearch,
  toRoom,
  type RoomDetailsResponse,
  type SearchResponse,
} from "./searchApi";

const BROWSE_KEY = "homie-browse-id";
let browsing: Promise<SearchResponse> | null = null;

/**
 * The home page needs a list of rooms. One browse search is saved per tab session and read again,
 * instead of saving a new search on every page load.
 */
async function browseSearch(): Promise<SearchResponse> {
  const savedId = sessionStorage.getItem(BROWSE_KEY);
  if (savedId) {
    try {
      return await readSearch(savedId);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
  }
  const created = await createSearch({ budget: BROWSE_BUDGET });
  sessionStorage.setItem(BROWSE_KEY, created.searchId);
  return created;
}

export const roomService = {
  async listRooms() {
    // One request at a time: development mode runs effects twice.
    browsing ??= browseSearch().finally(() => {
      browsing = null;
    });
    const result = await browsing;
    return result.results.map(({ room }) => toRoom(room));
  },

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
