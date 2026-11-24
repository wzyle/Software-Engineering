import type { CachedCommute, CommuteCacheRepository } from "../commute-cache.repository.js";

export class MemoryCommuteCacheRepository implements CommuteCacheRepository {
  private readonly entries = new Map<string, CachedCommute>();

  constructor(initial: readonly CachedCommute[] = []) {
    for (const entry of initial) {
      this.entries.set(MemoryCommuteCacheRepository.key(entry.roomId, entry.destinationKey), entry);
    }
  }

  private static key(roomId: string, destinationKey: string): string {
    return `${roomId}|${destinationKey}`;
  }

  async find(roomId: string, destinationKey: string): Promise<CachedCommute | null> {
    return this.entries.get(MemoryCommuteCacheRepository.key(roomId, destinationKey)) ?? null;
  }

  async save(entry: CachedCommute): Promise<void> {
    this.entries.set(MemoryCommuteCacheRepository.key(entry.roomId, entry.destinationKey), entry);
  }
}
