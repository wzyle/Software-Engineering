import { AppError } from "../../common/errors.js";
import type { RoomStatus } from "../../domain/room.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import type { SavedRoomRepository } from "../../infrastructure/repositories/saved-room.repository.js";
import { toRoomSummary } from "../rooms/room.mapper.js";

export interface SavedRoomDto {
  roomId: string;
  title: string;
  status: RoomStatus;
  savedAt: string;
  price: number;
  district: string;
  area: number;
  thumbnail: string | null;
}

export class SavedRoomService {
  constructor(
    private readonly saved: SavedRoomRepository,
    private readonly rooms: RoomRepository,
    private readonly now: () => Date,
  ) {}

  /** Only an AVAILABLE room can be saved: 404 when unknown or REMOVED, 410 when RENTED. */
  async save(userId: string, roomId: string): Promise<void> {
    const room = await this.rooms.findById(roomId);
    if (!room || room.status === "REMOVED") throw AppError.notFound(`Room not found: ${roomId}`);
    if (room.status === "RENTED") throw AppError.roomRented(`Room is rented: ${roomId}`);
    await this.saved.save({ userId, roomId: room.id, savedAt: this.now() });
  }

  async remove(userId: string, roomId: string): Promise<void> {
    await this.saved.remove(userId, roomId);
  }

  /** Rented and removed rooms stay in the list, so the user can see why and unsave them. */
  async list(userId: string): Promise<SavedRoomDto[]> {
    const entries = await this.saved.listByUser(userId);
    const rooms = await this.rooms.findByIds(entries.map((entry) => entry.roomId));
    const byId = new Map(rooms.map((room) => [room.id, room]));
    return entries.flatMap(({ roomId, savedAt }) => {
      const room = byId.get(roomId);
      if (!room) return [];
      const { title, status, price, district, area, images } = toRoomSummary(room);
      return [
        {
          roomId,
          title,
          status,
          savedAt: savedAt.toISOString(),
          price,
          district,
          area,
          thumbnail: images[0] ?? null,
        },
      ];
    });
  }
}
