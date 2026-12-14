import { AppError } from "../../common/errors.js";
import type { ReportRepository } from "../../infrastructure/repositories/report.repository.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";

/** API Contract v0.5, section 6.2. */
export const REPORT_MAX_PER_WINDOW = 5;
export const REPORT_WINDOW_MS = 86_400_000;
export const REPORT_TRUST_PENALTY = 1;

export class ReportService {
  constructor(
    private readonly reports: ReportRepository,
    private readonly rooms: RoomRepository,
    private readonly newId: () => string,
    private readonly now: () => Date,
  ) {}

  /** Returns the report id. 404 / 410 for the room, 409 duplicate, 429 over the quota. */
  async report(userId: string, roomId: string, reason: string): Promise<string> {
    const room = await this.rooms.findById(roomId);
    if (!room || room.status === "REMOVED") throw AppError.notFound(`Room not found: ${roomId}`);
    if (room.status === "RENTED") throw AppError.roomRented(`Room is rented: ${roomId}`);

    const id = this.newId();
    const createdAt = this.now();
    const outcome = await this.reports.submit(
      { id, userId, roomId: room.id, reason, createdAt },
      {
        since: new Date(createdAt.getTime() - REPORT_WINDOW_MS),
        max: REPORT_MAX_PER_WINDOW,
        penalty: REPORT_TRUST_PENALTY,
      },
    );
    // The room can change between the check above and the write.
    if (outcome === "NOT_FOUND") throw AppError.notFound(`Room not found: ${roomId}`);
    if (outcome === "RENTED") throw AppError.roomRented(`Room is rented: ${roomId}`);
    if (outcome === "DUPLICATE")
      throw new AppError(409, "DUPLICATE_REPORT", "You have already reported this room");
    if (outcome === "LIMIT")
      throw new AppError(429, "REPORT_LIMIT", "Report limit reached, try again later");
    return id;
  }
}
