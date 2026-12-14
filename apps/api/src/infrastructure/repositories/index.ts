import type { CommuteCacheRepository } from "./commute-cache.repository.js";
import type { ReportRepository } from "./report.repository.js";
import type { RoomRepository } from "./room.repository.js";
import type { SavedRoomRepository } from "./saved-room.repository.js";
import type { SearchRepository } from "./search.repository.js";

export interface Repositories {
  rooms: RoomRepository;
  searches: SearchRepository;
  commuteCache: CommuteCacheRepository;
  savedRooms: SavedRoomRepository;
  reports: ReportRepository;
}

export type {
  CommuteCacheRepository,
  ReportRepository,
  RoomRepository,
  SavedRoomRepository,
  SearchRepository,
};
