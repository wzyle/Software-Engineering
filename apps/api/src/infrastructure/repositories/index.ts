import type { AccountRepository } from "./account.repository.js";
import type { CommuteCacheRepository } from "./commute-cache.repository.js";
import type { RoomRepository } from "./room.repository.js";
import type { SearchRepository } from "./search.repository.js";

export interface Repositories {
  accounts: AccountRepository;
  rooms: RoomRepository;
  searches: SearchRepository;
  commuteCache: CommuteCacheRepository;
}

export type { CommuteCacheRepository, RoomRepository, SearchRepository };
