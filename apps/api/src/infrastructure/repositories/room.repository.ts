import type { Room, RoomStatus } from "../../domain/room.js";

export type RemoveRoomResult = "removed" | "already_removed" | "not_found";

export interface RoomRepository {
  findAll(filter?: { status?: RoomStatus }): Promise<Room[]>;
  findById(id: string): Promise<Room | null>;
  findByIds(ids: readonly string[]): Promise<Room[]>;
  findByProviderId(providerId: string): Promise<Room[]>;
  removeByProvider(id: string, providerId: string, now?: Date): Promise<RemoveRoomResult>;
  upsertBySourceUrl?(room: Omit<Room, "id"> & { id?: string }): Promise<"inserted" | "updated">;
}
