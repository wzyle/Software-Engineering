import mongoose from "mongoose";
import { describe, expect, it, vi } from "vitest";

import { fixtureId, makeRoom } from "../../../test-utils/fixtures.js";
import type { Models } from "../../db/schemas.js";
import { createMongoRepositories } from "./index.js";

const AT = new Date("2026-12-20T08:00:00Z");
const PHOTO = { url: "https://example.test/room.png", publicId: "room", order: 0 };
const OTHER = { url: "https://example.test/other.png", publicId: "other", order: 1 };
const listing = (images = [PHOTO]) => ({
  ...makeRoom(1),
  providerId: "provider-1",
  createdAt: AT,
  updatedAt: AT,
  images,
});

/** `live` is how many of the uploads still exist; `owned` is whether the listing was found. */
function setup({ live = 1, owned = true }: { live?: number; owned?: boolean } = {}) {
  const session = { id: "session" };
  const inSession = (value: unknown) => ({ session: vi.fn().mockResolvedValue(value) });
  const uploads = {
    create: vi.fn().mockResolvedValue(undefined),
    countDocuments: vi.fn(() => inSession(live)),
    updateMany: vi.fn().mockResolvedValue(undefined),
  };
  const rooms = {
    db: { transaction: vi.fn(async (work: (s: unknown) => Promise<unknown>) => work(session)) },
    create: vi.fn().mockResolvedValue(undefined),
    exists: vi.fn(() => inSession(owned ? { _id: 1 } : null)),
    updateOne: vi.fn().mockResolvedValue(undefined),
  };
  const { listings } = createMongoRepositories({ uploads, rooms } as unknown as Models);
  return { listings, uploads, rooms, session };
}

describe("MongoDB listings (no server) - publish", () => {
  it("claims the uploads and stores the room in one transaction", async () => {
    const { listings, uploads, rooms, session } = setup();
    await expect(listings.publish(listing())).resolves.toBe(true);
    expect(rooms.db.transaction).toHaveBeenCalledTimes(1);
    expect(uploads.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "provider-1" }),
      { $unset: { expiresAt: 1 } },
      { session },
    );
    expect(rooms.create).toHaveBeenCalledWith(
      [expect.objectContaining({ _id: new mongoose.Types.ObjectId(fixtureId(1)) })],
      { session },
    );
  });

  it("accepts only the provider's own uploads that have not expired", async () => {
    const { listings, uploads } = setup();
    await listings.publish(listing());
    expect(uploads.countDocuments).toHaveBeenCalledWith({
      userId: "provider-1",
      $and: [
        { $or: [{ publicId: PHOTO.publicId, url: PHOTO.url }] },
        { $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: AT } }] },
      ],
    });
  });

  it("stores nothing when one of two uploads is missing", async () => {
    const { listings, uploads, rooms } = setup({ live: 1 });
    await expect(listings.publish(listing([PHOTO, OTHER]))).resolves.toBe(false);
    expect(uploads.updateMany).not.toHaveBeenCalled();
    expect(rooms.create).not.toHaveBeenCalled();
  });

  it("passes on a database failure", async () => {
    const { listings, rooms } = setup();
    rooms.create.mockRejectedValue(new Error("write failed"));
    await expect(listings.publish(listing())).rejects.toThrow("write failed");
  });

  it("records an upload before the listing exists", async () => {
    const { listings, uploads } = setup();
    const upload = { ...PHOTO, userId: "provider-1", expiresAt: AT };
    await listings.saveUpload(upload as unknown as Parameters<typeof listings.saveUpload>[0]);
    expect(uploads.create).toHaveBeenCalledWith(upload);
  });
});

describe("MongoDB listings (no server) - update", () => {
  it("writes only the changed fields of the owner's listing", async () => {
    const { listings, uploads, rooms, session } = setup();
    const room = { ...listing(), price: 4_100_000 };
    await expect(listings.update(room, ["price", "updatedAt"], [])).resolves.toBe("updated");
    expect(rooms.updateOne).toHaveBeenCalledWith(
      {
        _id: new mongoose.Types.ObjectId(fixtureId(1)),
        providerId: "provider-1",
        status: { $ne: "REMOVED" },
      },
      { $set: { price: 4_100_000, updatedAt: AT } },
      { session },
    );
    expect(uploads.countDocuments).not.toHaveBeenCalled();
  });

  it("claims the photos added by the edit", async () => {
    const { listings, uploads, rooms } = setup({ live: 1 });
    const room = listing([PHOTO, OTHER]);
    await expect(listings.update(room, ["images"], [OTHER])).resolves.toBe("updated");
    expect(uploads.updateMany).toHaveBeenCalledTimes(1);
    expect(rooms.updateOne).toHaveBeenCalledTimes(1);
  });

  it("changes nothing when an added photo has expired", async () => {
    const { listings, uploads, rooms } = setup({ live: 0 });
    await expect(listings.update(listing(), ["images"], [PHOTO])).resolves.toBe("invalid_images");
    expect(uploads.updateMany).not.toHaveBeenCalled();
    expect(rooms.updateOne).not.toHaveBeenCalled();
  });

  it("does not find a listing that is removed or belongs to someone else", async () => {
    const { listings, rooms } = setup({ owned: false });
    await expect(listings.update(listing(), ["price"], [])).resolves.toBe("not_found");
    expect(rooms.updateOne).not.toHaveBeenCalled();
  });

  it("rejects an id that is not an ObjectId before opening a transaction", async () => {
    const { listings, rooms } = setup();
    const room = { ...listing(), id: "not-an-id" };
    await expect(listings.update(room, ["price"], [])).resolves.toBe("not_found");
    expect(rooms.db.transaction).not.toHaveBeenCalled();
  });
});
