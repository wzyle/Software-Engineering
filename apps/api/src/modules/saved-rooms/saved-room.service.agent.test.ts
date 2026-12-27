import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../common/errors.js";
import type { Room } from "../../domain/room.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import type {
  SavedRoom,
  SavedRoomRepository,
} from "../../infrastructure/repositories/saved-room.repository.js";
import { fixtureId, makeRoom } from "../../test-utils/fixtures.js";
import { SavedRoomService } from "./saved-room.service.js";

const NOW = new Date("2026-12-14T10:00:00.000Z");

function setup(rooms: Room[] = [], entries: SavedRoom[] = []) {
  const save = vi.fn<(entry: SavedRoom) => Promise<void>>().mockResolvedValue(undefined);
  const remove = vi
    .fn<(userId: string, roomId: string) => Promise<void>>()
    .mockResolvedValue(undefined);
  const listByUser = vi.fn<(userId: string) => Promise<SavedRoom[]>>().mockResolvedValue(entries);
  const findById = vi
    .fn<(id: string) => Promise<Room | null>>()
    .mockImplementation((id: string) =>
      Promise.resolve(rooms.find((room: Room) => room.id === id) ?? null),
    );
  const findByIds = vi
    .fn<(ids: readonly string[]) => Promise<Room[]>>()
    .mockImplementation((ids: readonly string[]) =>
      Promise.resolve(rooms.filter((room: Room) => ids.includes(room.id))),
    );
  const findAll = vi.fn<RoomRepository["findAll"]>().mockResolvedValue([]);
  const savedRepo: SavedRoomRepository = { save, remove, listByUser };
  // Provider listing methods are not used by this service.
  const roomRepo: RoomRepository = {
    findAll,
    findById,
    findByIds,
    findByProviderId: vi.fn(),
    removeByProvider: vi.fn(),
  };
  const now = vi.fn<() => Date>().mockReturnValue(NOW);
  const service = new SavedRoomService(savedRepo, roomRepo, now);
  return { service, save, remove, listByUser, findById, findByIds };
}

const entry = (n: number, savedAt: string): SavedRoom => ({
  userId: "u1",
  roomId: fixtureId(n),
  savedAt: new Date(savedAt),
});

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error: unknown) {
    return error;
  }
  return undefined;
}

describe("SavedRoomService normal cases", () => {
  it("saves an available room with the current time", async () => {
    const { service, save } = setup([makeRoom(1)]);
    await service.save("u1", fixtureId(1));
    expect(save).toHaveBeenCalledWith({ userId: "u1", roomId: fixtureId(1), savedAt: NOW });
  });

  it("removes a saved room for the user", async () => {
    const { service, remove } = setup();
    await service.remove("u1", fixtureId(1));
    expect(remove).toHaveBeenCalledWith("u1", fixtureId(1));
  });

  it("lists saved rooms in repository order with summary fields and ISO savedAt", async () => {
    const rooms = [
      makeRoom(1, { price: 3_000_000, area: 25, district: "Quận 1" }),
      makeRoom(2, { price: 4_000_000, area: 30 }),
    ];
    const { service } = setup(rooms, [
      entry(2, "2026-12-02T00:00:00.000Z"),
      entry(1, "2026-12-01T00:00:00.000Z"),
    ]);
    const result = await service.list("u1");
    expect(result.map((item) => item.roomId)).toEqual([fixtureId(2), fixtureId(1)]);
    expect(result[1]).toMatchObject({
      roomId: fixtureId(1),
      title: "Phòng thử nghiệm 1",
      status: "AVAILABLE",
      savedAt: "2026-12-01T00:00:00.000Z",
      price: 3_000_000,
      district: "Quận 1",
      area: 25,
    });
  });

  it("keeps rented and removed rooms in the list with their status", async () => {
    const rooms = [makeRoom(1, { status: "RENTED" }), makeRoom(2, { status: "REMOVED" })];
    const { service } = setup(rooms, [
      entry(1, "2026-12-02T00:00:00.000Z"),
      entry(2, "2026-12-01T00:00:00.000Z"),
    ]);
    const result = await service.list("u1");
    expect(result.map((item) => item.status)).toEqual(["RENTED", "REMOVED"]);
  });

  it("uses the image with the lowest order as thumbnail", async () => {
    const room = makeRoom(1, {
      images: [
        { url: "https://img/b.jpg", order: 2 },
        { url: "https://img/a.jpg", order: 1 },
      ],
    });
    const { service } = setup([room], [entry(1, "2026-12-01T00:00:00.000Z")]);
    const [item] = await service.list("u1");
    expect(item?.thumbnail).toBe("https://img/a.jpg");
  });
});

describe("SavedRoomService boundary cases", () => {
  it("returns an empty list when the user saved nothing", async () => {
    const { service } = setup();
    expect(await service.list("u1")).toEqual([]);
  });

  it("returns a null thumbnail when the room has no images", async () => {
    const { service } = setup(
      [makeRoom(1, { images: [] })],
      [entry(1, "2026-12-01T00:00:00.000Z")],
    );
    const [item] = await service.list("u1");
    expect(item?.thumbnail).toBeNull();
  });

  it("returns the only image as thumbnail when there is exactly one", async () => {
    const room = makeRoom(1, { images: [{ url: "https://img/only.jpg", order: 0 }] });
    const { service } = setup([room], [entry(1, "2026-12-01T00:00:00.000Z")]);
    const [item] = await service.list("u1");
    expect(item?.thumbnail).toBe("https://img/only.jpg");
  });

  it("lists a single saved room as a one-item list", async () => {
    const { service } = setup([makeRoom(1)], [entry(1, "2026-12-01T00:00:00.000Z")]);
    expect(await service.list("u1")).toHaveLength(1);
  });

  it("passes an empty id list to the room repository when nothing is saved", async () => {
    const { service, findByIds } = setup();
    await service.list("u1");
    expect(findByIds).toHaveBeenCalledWith([]);
  });

  it("keeps a room with price zero in the list", async () => {
    const { service } = setup([makeRoom(1, { price: 0 })], [entry(1, "2026-12-01T00:00:00.000Z")]);
    const [item] = await service.list("u1");
    expect(item?.price).toBe(0);
  });

  it("skips a saved entry whose room no longer exists", async () => {
    const { service } = setup(
      [makeRoom(1)],
      [entry(2, "2026-12-02T00:00:00.000Z"), entry(1, "2026-12-01T00:00:00.000Z")],
    );
    const result = await service.list("u1");
    expect(result.map((item) => item.roomId)).toEqual([fixtureId(1)]);
  });

  it("rejects saving with an empty room id as not found", async () => {
    const { service, save } = setup([makeRoom(1)]);
    const error = await rejection(service.save("u1", ""));
    expect(error).toMatchObject({ status: 404, code: "NOT_FOUND" });
    expect(save).not.toHaveBeenCalled();
  });
});

describe("SavedRoomService error cases", () => {
  it("rejects saving an unknown room with 404 NOT_FOUND", async () => {
    const { service, save } = setup([makeRoom(1)]);
    const error = await rejection(service.save("u1", fixtureId(99)));
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 404, code: "NOT_FOUND" });
    expect(save).not.toHaveBeenCalled();
  });

  it("rejects saving a removed room with 404 NOT_FOUND", async () => {
    const { service, save } = setup([makeRoom(1, { status: "REMOVED" })]);
    const error = await rejection(service.save("u1", fixtureId(1)));
    expect(error).toMatchObject({ status: 404, code: "NOT_FOUND" });
    expect(save).not.toHaveBeenCalled();
  });

  it("rejects saving a rented room with 410 ROOM_RENTED", async () => {
    const { service, save } = setup([makeRoom(1, { status: "RENTED" })]);
    const error = await rejection(service.save("u1", fixtureId(1)));
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 410, code: "ROOM_RENTED" });
    expect(save).not.toHaveBeenCalled();
  });

  it("passes on a failure of the room lookup when saving", async () => {
    const { service, findById, save } = setup();
    findById.mockRejectedValue(new Error("db down"));
    await expect(service.save("u1", fixtureId(1))).rejects.toThrow("db down");
    expect(save).not.toHaveBeenCalled();
  });

  it("passes on a failure of the saved repository when saving", async () => {
    const { service, save } = setup([makeRoom(1)]);
    save.mockRejectedValue(new Error("write failed"));
    await expect(service.save("u1", fixtureId(1))).rejects.toThrow("write failed");
  });

  it("passes on a failure of the saved repository when removing", async () => {
    const { service, remove } = setup();
    remove.mockRejectedValue(new Error("write failed"));
    await expect(service.remove("u1", fixtureId(1))).rejects.toThrow("write failed");
  });

  it("passes on a failure of the saved repository when listing", async () => {
    const { service, listByUser, findByIds } = setup();
    listByUser.mockRejectedValue(new Error("read failed"));
    await expect(service.list("u1")).rejects.toThrow("read failed");
    expect(findByIds).not.toHaveBeenCalled();
  });

  it("passes on a failure of the room repository when listing", async () => {
    const { service, findByIds } = setup([], [entry(1, "2026-12-01T00:00:00.000Z")]);
    findByIds.mockRejectedValue(new Error("read failed"));
    await expect(service.list("u1")).rejects.toThrow("read failed");
  });
});
