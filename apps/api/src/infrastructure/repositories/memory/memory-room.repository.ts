import { newId } from "../../../common/ids.js";
import type { Room } from "../../../domain/room.js";
import type { RemoveRoomResult, RoomRepository } from "../room.repository.js";

export class MemoryRoomRepository implements RoomRepository {
  private readonly rooms: Map<string, Room>;

  constructor(rooms: readonly Room[]) {
    this.rooms = new Map(rooms.map((room) => [room.id, room]));
  }

  insert(room: Room): void {
    if (this.rooms.has(room.id)) throw new Error("Room ID already exists");
    this.rooms.set(room.id, room);
  }

  /** Overwrites a stored room. Returns false when the id is unknown. */
  replace(room: Room): boolean {
    if (!this.rooms.has(room.id)) return false;
    this.rooms.set(room.id, room);
    return true;
  }

  async findAll(filter?: { status?: Room["status"] }): Promise<Room[]> {
    const all = [...this.rooms.values()];
    return filter?.status ? all.filter((room) => room.status === filter.status) : all;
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

  async findByProviderId(providerId: string): Promise<Room[]> {
    return [...this.rooms.values()]
      .filter((room) => room.providerId === providerId && room.status !== "REMOVED")
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async removeByProvider(
    id: string,
    providerId: string,
    now = new Date(),
  ): Promise<RemoveRoomResult> {
    const room = this.rooms.get(id);
    if (!room || room.providerId !== providerId) return "not_found";
    if (room.status === "REMOVED") return "already_removed";
    this.rooms.set(id, { ...room, status: "REMOVED", updatedAt: now });
    return "removed";
  }

  async upsertBySourceUrl(
    input: Omit<Room, "id"> & { id?: string },
  ): Promise<"inserted" | "updated"> {
    const existing = [...this.rooms.values()].find(
      (room) => room.source.url && room.source.url === input.source.url,
    );
    if (existing) {
      this.rooms.set(existing.id, {
        ...input,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: input.updatedAt,
      });
      return "updated";
    }
    const id = input.id ?? newId();
    this.rooms.set(id, { ...input, id });
    return "inserted";
  }
}
