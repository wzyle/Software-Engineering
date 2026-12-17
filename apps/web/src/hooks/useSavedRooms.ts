import { createContext, useContext } from "react";
import type { SavedRoomDto } from "../../../api/src/modules/saved-rooms/saved-room.service";

export type { SavedRoomDto };

export interface SavedRoomsApi {
  /** The session's access token, null for a guest. */
  token: string | null;
  /** null while loading, or when signed out */
  items: readonly SavedRoomDto[] | null;
  failed: boolean;
  reload: () => void;
  isSaved: (roomId: string) => boolean;
  /** A guest gets the login dialog; the room is saved once a session arrives. */
  toggle: (roomId: string) => void;
  askLogin: () => void;
}

export const SavedRoomsContext = createContext<SavedRoomsApi | null>(null);

export function useSavedRooms(): SavedRoomsApi {
  const api = useContext(SavedRoomsContext);
  if (!api) throw new Error("useSavedRooms must be used inside <SavedRoomsProvider>");
  return api;
}
