import { MemoryAccounts } from "./accounts.js";
import { createSeedData } from "../../../data/seed/index.js";
import type { Room } from "../../../domain/room.js";
import type { Repositories } from "../index.js";
import { MemoryCommuteCacheRepository } from "./memory-commute-cache.repository.js";
import { MemoryRoomRepository } from "./memory-room.repository.js";
import { MemorySearchRepository } from "./memory-search.repository.js";

/** In-process repositories. They start with the seed rooms and the seeded cached route. */
export function createMemoryRepositories(rooms?: readonly Room[]): Repositories {
  const seed = createSeedData();
  return {
    accounts: new MemoryAccounts(),
    rooms: new MemoryRoomRepository(rooms ?? seed.rooms),
    searches: new MemorySearchRepository(),
    commuteCache: new MemoryCommuteCacheRepository(rooms ? [] : seed.commuteCache),
  };
}
