import type { Room } from "../../../domain/room.js";
import type { RoomRepository } from "../room.repository.js";

export class MemoryRoomRepository implements RoomRepository {
  private readonly rooms: Map<string, Room>;

  constructor(rooms: readonly Room[]) {
    this.rooms = new Map(rooms.map((room) => [room.id, room]));
  }

  async findAll(filter?: { status?: Room["status"]; providerId?: string }): Promise<Room[]> {
    const all = [...this.rooms.values()];
    return all.filter(
      (room) =>
        (!filter?.status || room.status === filter.status) &&
        (filter?.providerId === undefined || room.providerId === filter.providerId),
    );
  }

  async findById(id: string): Promise<Room | null> {
    return this.rooms.get(id) ?? null;
  }

  async findByIds(ids: readonly string[]): Promise<Room[]> {
    return ids.flatMap((id) => {
      const room = this.rooms.get(id);
      return room ? [room] : [];
    });
  }
}
