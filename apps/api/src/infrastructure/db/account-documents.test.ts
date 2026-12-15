import mongoose, { Types } from "mongoose";
import { expect, it } from "vitest";
import { createModels } from "./schemas.js";

// Validate the Atlas document shapes and indexes without connecting or creating collections.
const models = createModels(mongoose.createConnection());

it("indexes account identities, revocable sessions and saved-room pairs", () => {
  expect(models.users.schema.indexes()).toContainEqual([
    { email: 1 },
    expect.objectContaining({ unique: true }),
  ]);
  expect(models.sessions.schema.indexes()).toContainEqual([
    { tokenHash: 1 },
    expect.objectContaining({ unique: true }),
  ]);
  expect(models.sessions.schema.indexes()).toContainEqual([
    { expiresAt: 1 },
    expect.objectContaining({ expireAfterSeconds: 0 }),
  ]);
  expect(models.savedRooms.schema.indexes()).toContainEqual([
    { userId: 1, roomId: 1 },
    expect.objectContaining({ unique: true }),
  ]);
});

it("stores ObjectId references and drops plaintext credentials", async () => {
  const userId = new Types.ObjectId().toHexString();
  const user = new models.users({
    _id: userId,
    fullName: "Test",
    email: "account@example.test",
    role: "ROOM_SEEKER",
    passwordHash: "test-hash",
    password: "not-stored",
    createdAt: new Date(),
    version: 0,
  });
  const session = new models.sessions({
    userId,
    tokenHash: "token-hash",
    accessToken: "not-stored",
    expiresAt: new Date(),
    version: 0,
  });
  await user.validate();
  await session.validate();
  expect(user.toObject()).not.toHaveProperty("password");
  expect(session.toObject()).not.toHaveProperty("accessToken");
  expect(session.userId.toHexString()).toBe(user._id.toHexString());
  expect(session.revokedAt).toBeNull();
});
