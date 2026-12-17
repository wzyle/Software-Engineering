import mongoose from "mongoose";
import { describe, expect, it, vi } from "vitest";
import { fixtureId } from "../../../test-utils/fixtures.js";
import { createModels, type Models } from "../../db/schemas.js";
import { createMongoRepositories } from "./index.js";

const exec = (value?: unknown) => ({ exec: vi.fn().mockResolvedValue(value) });

interface State {
  duplicate?: boolean;
  recent?: number;
  room?: { status: string } | null;
}

function setup({ duplicate = false, recent = 0, room = { status: "AVAILABLE" } }: State = {}) {
  const session = {
    withTransaction: vi.fn(async (work: () => Promise<void>) => work()),
    endSession: vi.fn(),
  };
  const listingReports = {
    db: { startSession: vi.fn().mockResolvedValue(session) },
    exists: vi.fn(() => ({ session: () => exec(duplicate ? { _id: 1 } : null) })),
    countDocuments: vi.fn(() => ({ session: () => exec(recent) })),
    create: vi.fn(),
  };
  const reportLocks = { updateOne: vi.fn(() => exec()) };
  const rooms = {
    findById: vi.fn(() => ({ session: () => ({ lean: () => exec(room) }) })),
    updateOne: vi.fn(() => exec()),
  };
  const { reports } = createMongoRepositories({
    listingReports,
    reportLocks,
    rooms,
  } as unknown as Models);
  const submit = () =>
    reports.submit(
      { id: fixtureId(9), userId: "u1", roomId: fixtureId(1), reason: "x", createdAt: new Date() },
      { since: new Date(0), max: 5, penalty: 1 },
    );
  return { submit, session, listingReports, reportLocks, rooms };
}

describe("MongoDB listing reports (no server)", () => {
  it("has the indexes of the contract", () => {
    const { listingReports } = createModels(mongoose.createConnection());
    expect(listingReports.schema.indexes()).toEqual(
      expect.arrayContaining([
        [{ userId: 1, roomId: 1 }, expect.objectContaining({ unique: true })],
        [{ userId: 1, createdAt: 1 }, expect.anything()],
      ]),
    );
  });

  it("stores the report and lowers trustScore in one transaction", async () => {
    const { submit, session, listingReports, rooms } = setup();
    expect(await submit()).toBe("ACCEPTED");
    expect(listingReports.create).toHaveBeenCalledWith(expect.any(Array), { session });
    expect(rooms.updateOne).toHaveBeenCalledWith(
      { _id: new mongoose.Types.ObjectId(fixtureId(1)) },
      { $inc: { trustScore: -1 } },
      { session },
    );
    expect(session.endSession).toHaveBeenCalled();
  });

  it.each([
    ["DUPLICATE", { duplicate: true }],
    ["LIMIT", { recent: 5 }],
    ["NOT_FOUND", { room: null }],
    ["NOT_FOUND", { room: { status: "REMOVED" } }],
    ["RENTED", { room: { status: "RENTED" } }],
  ])("writes nothing when the result is %s", async (outcome, state) => {
    const { submit, listingReports, rooms } = setup(state);
    expect(await submit()).toBe(outcome);
    expect(listingReports.create).not.toHaveBeenCalled();
    expect(rooms.updateOne).not.toHaveBeenCalled();
  });
});
