import type {
  ListingReport,
  ReportOutcome,
  ReportRepository,
  ReportRules,
} from "../report.repository.js";
import type { RoomRepository } from "../room.repository.js";

export class MemoryReportRepository implements ReportRepository {
  private readonly reports: ListingReport[] = [];

  constructor(private readonly rooms: RoomRepository) {}

  async submit(report: ListingReport, rules: ReportRules): Promise<ReportOutcome> {
    // The memory room repository returns the stored object, so changing it persists.
    const room = await this.rooms.findById(report.roomId);
    // No await from here on: concurrent requests cannot run between the checks and the write.
    if (!room || room.status === "REMOVED") return "NOT_FOUND";
    if (room.status === "RENTED") return "RENTED";
    const mine = this.reports.filter((entry) => entry.userId === report.userId);
    if (mine.some((entry) => entry.roomId === report.roomId)) return "DUPLICATE";
    if (mine.filter((entry) => entry.createdAt > rules.since).length >= rules.max) return "LIMIT";
    this.reports.push({ ...report });
    room.trustScore -= rules.penalty;
    return "ACCEPTED";
  }
}
