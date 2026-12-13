import type { SavedRoom, SavedRoomRepository } from "../saved-room.repository.js";

export class MemorySavedRoomRepository implements SavedRoomRepository {
  private readonly entries = new Map<string, SavedRoom>();

  async save(entry: SavedRoom): Promise<void> {
    const key = `${entry.userId}:${entry.roomId}`;
    if (!this.entries.has(key)) this.entries.set(key, { ...entry });
  }

  async remove(userId: string, roomId: string): Promise<void> {
    this.entries.delete(`${userId}:${roomId}`);
  }

  async listByUser(userId: string): Promise<SavedRoom[]> {
    return [...this.entries.values()]
      .filter((entry) => entry.userId === userId)
      .sort((a, b) => b.savedAt.getTime() - a.savedAt.getTime());
  }
}
