import { createSeedData } from "../../../data/seed/index.js";
import type { Room } from "../../../domain/room.js";
import type { Repositories } from "../index.js";
import { MemoryAccounts } from "./accounts.js";
import { MemoryCommuteCacheRepository } from "./memory-commute-cache.repository.js";
import { MemoryListingRepository } from "./memory-listing.repository.js";
import { MemoryReportRepository } from "./memory-report.repository.js";
import { MemoryRoomRepository } from "./memory-room.repository.js";
import { MemorySavedRoomRepository } from "./memory-saved-room.repository.js";
import { MemorySearchRepository } from "./memory-search.repository.js";

/** In-process repositories. They start with the seed rooms and the seeded cached route. */
export function createMemoryRepositories(rooms?: readonly Room[]): Repositories {
  const seed = createSeedData();
  const roomRepository = new MemoryRoomRepository(rooms ?? seed.rooms);
  return {
    accounts: new MemoryAccounts(),
    rooms: roomRepository,
    reports: new MemoryReportRepository(roomRepository),
    listings: new MemoryListingRepository(roomRepository),
    searches: new MemorySearchRepository(),
    savedRooms: new MemorySavedRoomRepository(),
    commuteCache: new MemoryCommuteCacheRepository(rooms ? [] : seed.commuteCache),
  };
}
