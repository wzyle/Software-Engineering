import mongoose, { Types } from "mongoose";
import { describe, expect, it, vi } from "vitest";
import { createModels } from "../../db/schemas.js";
import type { Account } from "../account.repository.js";
import { MongoAccounts } from "./accounts.js";

const id = new Types.ObjectId();
const user: Account = {
  _id: id.toHexString(),
  fullName: "Minh",
  role: "ROOM_SEEKER",
  email: "minh@example.com",
  passwordHash: "old-hash",
  version: 2,
  createdAt: new Date("2026-12-01T10:00:00Z"),
};
const now = new Date("2026-12-12T10:00:00Z");

// Use real Mongoose casting and validation. No connection URI or database operations.
function setup() {
  const models = createModels(mongoose.createConnection());
  const users = { insertOne: vi.fn(), findOne: vi.fn(), updateOne: vi.fn() };
  const sessions = {
    insertOne: vi.fn(),
    findOne: vi.fn(),
    updateOne: vi.fn(),
    updateMany: vi.fn(),
  };
  Object.assign(models.users.collection, users);
  Object.assign(models.sessions.collection, sessions);
  return { accounts: new MongoAccounts(models), users, sessions };
}

describe("HM-47 MongoAccounts (offline)", () => {
  it("maps account IDs both ways and distinguishes duplicate email from storage failure", async () => {
    const { accounts, users } = setup();
    users.insertOne
      .mockResolvedValueOnce({ insertedId: id })
      .mockRejectedValueOnce(Object.assign(new Error("duplicate"), { code: 11000 }))
      .mockRejectedValueOnce(new Error("unavailable"));
    expect(await accounts.create(user)).toBe(true);
    expect(users.insertOne.mock.calls[0][0]).toEqual({ ...user, _id: id });
    expect(await accounts.create(user)).toBe(false);
    await expect(accounts.create(user)).rejects.toThrow("unavailable");
    users.findOne.mockResolvedValueOnce({ ...user, _id: id }).mockResolvedValueOnce(null);
    expect(await accounts.byEmail(user.email)).toEqual(user);
    expect(users.findOne.mock.calls[0][0]).toEqual({ email: user.email });
    expect(await accounts.byId(user._id)).toBeNull();
    expect(users.findOne.mock.calls[1][0]).toEqual({ _id: id });
  });

  it("looks up a session by token hash and only revokes that active session", async () => {
    const { accounts, sessions } = setup();
    const session = {
      tokenHash: "hash",
      userId: user._id,
      version: 2,
      expiresAt: now,
      revokedAt: null,
    };
    sessions.insertOne.mockResolvedValue({ insertedId: new Types.ObjectId() });
    await accounts.addSession(session);
    expect(sessions.insertOne.mock.calls[0][0]).toMatchObject({ ...session, userId: id });
    sessions.findOne.mockResolvedValueOnce({ ...session, userId: id }).mockResolvedValueOnce(null);
    expect(await accounts.session("hash")).toEqual(session);
    expect(sessions.findOne.mock.calls[0][0]).toEqual({ tokenHash: "hash" });
    expect(await accounts.session("unknown")).toBeNull();
    sessions.updateOne.mockResolvedValue({ modifiedCount: 1 });
    await accounts.revoke("hash", now);
    expect(sessions.updateOne.mock.calls[0].slice(0, 2)).toEqual([
      { tokenHash: "hash", revokedAt: null },
      { $set: { revokedAt: now } },
    ]);
  });

  it("increments the password version once and never revokes a newer session on a stale update", async () => {
    const { accounts, users, sessions } = setup();
    users.updateOne
      .mockResolvedValueOnce({ modifiedCount: 1 })
      .mockResolvedValueOnce({ modifiedCount: 0 });
    sessions.updateMany.mockResolvedValue({ modifiedCount: 2 });
    expect(await accounts.changePassword(user, "new-hash", now)).toBe(true);
    expect(users.updateOne.mock.calls[0].slice(0, 2)).toEqual([
      { _id: id, version: 2 },
      { $inc: { version: 1 }, $set: { passwordHash: "new-hash" } },
    ]);
    expect(await accounts.changePassword(user, "stale-hash", now)).toBe(false);
    expect(sessions.updateMany).toHaveBeenCalledTimes(1);
    expect(sessions.updateMany.mock.calls[0].slice(0, 2)).toEqual([
      { userId: id, version: 2, revokedAt: null },
      { $set: { revokedAt: now } },
    ]);
  });
});
