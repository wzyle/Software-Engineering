import mongoose from "mongoose";
import { describe, expect, it, vi } from "vitest";
import { fixtureId } from "../../../test-utils/fixtures.js";
import { createModels, type Models } from "../../db/schemas.js";
import { createMongoRepositories } from "./index.js";

const exec = () => ({ exec: vi.fn().mockResolvedValue(undefined) });

function setup() {
  const model = { updateOne: vi.fn(exec), deleteOne: vi.fn(exec) };
  const { savedRooms } = createMongoRepositories({ savedRooms: model } as unknown as Models);
  return { model, savedRooms };
}

describe("MongoDB saved rooms (no server)", () => {
  it("has a unique index on userId and roomId", () => {
    const { savedRooms } = createModels(mongoose.createConnection());
    expect(savedRooms.schema.indexes()).toContainEqual([
      { userId: 1, roomId: 1 },
      expect.objectContaining({ unique: true }),
    ]);
  });

  it("upserts without changing the first savedAt", async () => {
    const { model, savedRooms } = setup();
    const savedAt = new Date("2026-12-14T00:00:00Z");
    await savedRooms.save({ userId: "u1", roomId: fixtureId(1), savedAt });
    expect(model.updateOne).toHaveBeenCalledWith(
      { userId: "u1", roomId: new mongoose.Types.ObjectId(fixtureId(1)) },
      { $setOnInsert: { savedAt } },
      { upsert: true },
    );
  });

  it("ignores removing an id that is not an ObjectId", async () => {
    const { model, savedRooms } = setup();
    await savedRooms.remove("u1", "not-an-id");
    expect(model.deleteOne).not.toHaveBeenCalled();
  });
});
