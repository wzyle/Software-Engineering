import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../common/errors.js";
import type { Room } from "../../domain/room.js";
import type {
  ListingReport,
  ReportOutcome,
  ReportRepository,
  ReportRules,
} from "../../infrastructure/repositories/report.repository.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import { fixtureId, makeRoom } from "../../test-utils/fixtures.js";
import {
  REPORT_MAX_PER_WINDOW,
  REPORT_TRUST_PENALTY,
  REPORT_WINDOW_MS,
  ReportService,
} from "./report.service.js";

const NOW = new Date("2026-12-14T10:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

function setup(room: Room | null, outcome: ReportOutcome = "ACCEPTED") {
  const submit = vi
    .fn<(report: ListingReport, rules: ReportRules) => Promise<ReportOutcome>>()
    .mockResolvedValue(outcome);
  const findById = vi.fn<(id: string) => Promise<Room | null>>().mockResolvedValue(room);
  const findByIds = vi.fn<RoomRepository["findByIds"]>().mockResolvedValue([]);
  const findAll = vi.fn<RoomRepository["findAll"]>().mockResolvedValue([]);
  const reports: ReportRepository = { submit };
  // Provider listing methods are not used by this service.
  const rooms: RoomRepository = {
    findAll,
    findById,
    findByIds,
    findByProviderId: vi.fn(),
    removeByProvider: vi.fn(),
  };
  const newId = vi.fn<() => string>().mockReturnValue("report-1");
  const now = vi.fn<() => Date>().mockReturnValue(NOW);
  const service = new ReportService(reports, rooms, newId, now);
  return { service, submit, findById, newId, now };
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error: unknown) {
    return error;
  }
  return undefined;
}

function expectAppError(error: unknown, status: number, code: string): void {
  expect(error).toBeInstanceOf(AppError);
  const appError = error as AppError;
  expect(appError.status).toBe(status);
  expect(appError.code).toBe(code);
}

const ROOM_ID = fixtureId(1);

describe("ReportService.report - normal", () => {
  it("returns the new report id when the room is available and the report is accepted", async () => {
    const { service } = setup(makeRoom(1));
    await expect(service.report("u1", ROOM_ID, "Wrong price")).resolves.toBe("report-1");
  });

  it("stores the report with the user, room, reason and current time", async () => {
    const { service, submit } = setup(makeRoom(1));
    await service.report("u1", ROOM_ID, "Wrong price");
    const stored = submit.mock.calls[0]?.[0];
    expect(stored).toEqual({
      id: "report-1",
      userId: "u1",
      roomId: ROOM_ID,
      reason: "Wrong price",
      createdAt: NOW,
    });
  });

  it("counts reports from the last 24 hours, up to 5, with a trust penalty of 1", async () => {
    const { service, submit } = setup(makeRoom(1));
    await service.report("u1", ROOM_ID, "Wrong price");
    const rules = submit.mock.calls[0]?.[1];
    expect(rules?.since).toEqual(new Date(NOW.getTime() - DAY_MS));
    expect(rules?.max).toBe(5);
    expect(rules?.penalty).toBe(1);
  });

  it("publishes the documented contract constants", () => {
    expect(REPORT_MAX_PER_WINDOW).toBe(5);
    expect(REPORT_WINDOW_MS).toBe(DAY_MS);
    expect(REPORT_TRUST_PENALTY).toBe(1);
  });
});

describe("ReportService.report - boundary", () => {
  it("accepts a report with an empty reason string without failing in the service", async () => {
    const { service, submit } = setup(makeRoom(1));
    await expect(service.report("u1", ROOM_ID, "")).resolves.toBe("report-1");
    expect(submit.mock.calls[0]?.[0].reason).toBe("");
  });

  it("starts the quota window exactly 24 hours before the report time, not 24 hours and 1 ms", async () => {
    const { service, submit } = setup(makeRoom(1));
    await service.report("u1", ROOM_ID, "x");
    const since = submit.mock.calls[0]?.[1].since as Date;
    expect(NOW.getTime() - since.getTime()).toBe(86_400_000);
  });

  it("uses a window start that moves with the clock", async () => {
    const { service, submit, now } = setup(makeRoom(1));
    const later = new Date("2027-01-01T00:00:00.000Z");
    now.mockReturnValue(later);
    await service.report("u1", ROOM_ID, "x");
    expect(submit.mock.calls[0]?.[1].since).toEqual(new Date(later.getTime() - DAY_MS));
    expect(submit.mock.calls[0]?.[0].createdAt).toEqual(later);
  });

  it("treats a room that is neither rented nor removed (AVAILABLE) as reportable", async () => {
    const { service } = setup(makeRoom(1, { status: "AVAILABLE" }));
    await expect(service.report("u1", ROOM_ID, "x")).resolves.toBe("report-1");
  });

  it("rejects the 6th report in a window with 429 and accepts when the repository says ACCEPTED", async () => {
    const limited = setup(makeRoom(1), "LIMIT");
    expectAppError(
      await rejection(limited.service.report("u1", ROOM_ID, "x")),
      429,
      "REPORT_LIMIT",
    );
    const accepted = setup(makeRoom(1), "ACCEPTED");
    await expect(accepted.service.report("u1", ROOM_ID, "x")).resolves.toBe("report-1");
  });
});

describe("ReportService.report - errors", () => {
  it("answers 404 when the room does not exist and never writes a report", async () => {
    const { service, submit } = setup(null);
    expectAppError(await rejection(service.report("u1", "missing", "x")), 404, "NOT_FOUND");
    expect(submit).not.toHaveBeenCalled();
  });

  it("answers 404 when the room was removed and never writes a report", async () => {
    const { service, submit } = setup(makeRoom(1, { status: "REMOVED" }));
    expectAppError(await rejection(service.report("u1", ROOM_ID, "x")), 404, "NOT_FOUND");
    expect(submit).not.toHaveBeenCalled();
  });

  it("answers 410 when the room is rented and never writes a report", async () => {
    const { service, submit } = setup(makeRoom(1, { status: "RENTED" }));
    expectAppError(await rejection(service.report("u1", ROOM_ID, "x")), 410, "ROOM_RENTED");
    expect(submit).not.toHaveBeenCalled();
  });

  it("answers 404 when the room disappears between the check and the write", async () => {
    const { service } = setup(makeRoom(1), "NOT_FOUND");
    expectAppError(await rejection(service.report("u1", ROOM_ID, "x")), 404, "NOT_FOUND");
  });

  it("answers 410 when the room becomes rented between the check and the write", async () => {
    const { service } = setup(makeRoom(1), "RENTED");
    expectAppError(await rejection(service.report("u1", ROOM_ID, "x")), 410, "ROOM_RENTED");
  });

  it("answers 409 when the user already reported this room", async () => {
    const { service } = setup(makeRoom(1), "DUPLICATE");
    expectAppError(await rejection(service.report("u1", ROOM_ID, "x")), 409, "DUPLICATE_REPORT");
  });

  it("answers 429 when the user is over the report quota", async () => {
    const { service } = setup(makeRoom(1), "LIMIT");
    expectAppError(await rejection(service.report("u1", ROOM_ID, "x")), 429, "REPORT_LIMIT");
  });

  it("passes on the failure when the room lookup fails", async () => {
    const { service, findById, submit } = setup(makeRoom(1));
    findById.mockRejectedValue(new Error("db down"));
    const error = await rejection(service.report("u1", ROOM_ID, "x"));
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("db down");
    expect(submit).not.toHaveBeenCalled();
  });

  it("passes on the failure when saving the report fails", async () => {
    const { service, submit } = setup(makeRoom(1));
    submit.mockRejectedValue(new Error("write failed"));
    const error = await rejection(service.report("u1", ROOM_ID, "x"));
    expect((error as Error).message).toBe("write failed");
  });
});
