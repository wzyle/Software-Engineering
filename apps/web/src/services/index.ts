import { mockPlaceService, type PlaceService } from "./placeService";
import { mockRoomService, type RoomService } from "./roomService";

/**
 * Single place that decides which implementation the app uses.
 * Replace the mock services with HTTP ones when the API is ready.
 */
export const roomService: RoomService = mockRoomService;
export const placeService: PlaceService = mockPlaceService;

export type { PlaceService, RoomService };
