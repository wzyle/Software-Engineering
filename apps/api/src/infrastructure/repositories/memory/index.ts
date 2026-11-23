import { createSeedRooms } from "../../../data/seed/rooms.seed.js";
import type { Room } from "../../../domain/room.js";
import type { Repositories } from "../index.js";
import { MemoryCommuteCacheRepository } from "./memory-commute-cache.repository.js";
import { MemoryRoomRepository } from "./memory-room.repository.js";
import { MemorySearchRepository } from "./memory-search.repository.js";

/** In-process repositories. Rooms default to the 12 prototype rooms. */
export function createMemoryRepositories(rooms: readonly Room[] = createSeedRooms()): Repositories {
  return {
    rooms: new MemoryRoomRepository(rooms),
    searches: new MemorySearchRepository(),
    commuteCache: new MemoryCommuteCacheRepository(),
  };
}
