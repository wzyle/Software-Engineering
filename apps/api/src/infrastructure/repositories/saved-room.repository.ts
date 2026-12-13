export interface SavedRoom {
  userId: string;
  roomId: string;
  savedAt: Date;
}

export interface SavedRoomRepository {
  /** Saving twice keeps the first savedAt. */
  save(entry: SavedRoom): Promise<void>;
  remove(userId: string, roomId: string): Promise<void>;
  /** The newest first. */
  listByUser(userId: string): Promise<SavedRoom[]>;
}
