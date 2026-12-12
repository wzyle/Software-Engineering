import type { Room, RoomStatus } from "../../domain/room.js";

export interface RoomRepository {
  findAll(filter?: { status?: RoomStatus; providerId?: string }): Promise<Room[]>;
  findById(id: string): Promise<Room | null>;
  findByIds(ids: readonly string[]): Promise<Room[]>;
}
