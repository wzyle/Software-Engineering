import { describe, expect, it } from "vitest";
import { MemoryRoomRepository } from "../../infrastructure/repositories/memory/memory-room.repository.js";
import { createSeedRooms } from "./rooms.seed.js";
import { rid } from "../../test-utils/ids.js";

describe("room seed", () => {
  const rooms = createSeedRooms();

  it("contains the 12 prototype rooms (AVAILABLE) plus one RENTED and one REMOVED room", () => {
    expect(rooms).toHaveLength(14);
    expect(rooms.map((r) => r.id)).toEqual(Array.from({ length: 14 }, (_, i) => rid(i + 1)));
    expect(rooms.every((r) => /^[0-9a-f]{24}$/.test(r.id))).toBe(true);
    expect(rooms.slice(0, 12).every((r) => r.status === "AVAILABLE")).toBe(true);
    expect(rooms[12]?.status).toBe("RENTED");
    expect(rooms[13]?.status).toBe("REMOVED");
  });

  it("stores noise and traffic as 'higher is worse' scores", () => {
    const first = rooms[0];
    // prototype ENV[1] = [quiet 6, traffic 5]
    expect(first?.noiseScore).toBe(4);
    expect(first?.trafficScore).toBe(5);
    expect(
      rooms.every((r) => r.noiseScore !== null && r.noiseScore >= 0 && r.noiseScore <= 10),
    ).toBe(true);
  });

  it("fills the contract fields", () => {
    const room = rooms[2];
    expect(room?.fees).toEqual({ electricity: 4000, water: 100000, internet: 0, parking: 50000 });
    expect(room?.depositMonths).toBe(2);
    expect(room?.host.zalo).toBe("0938221490");
    expect(room?.trustScore).toBeGreaterThanOrEqual(70);
    expect(room?.trustScore).toBeLessThanOrEqual(95);
  });

  it("returns fresh objects on every call", () => {
    expect(createSeedRooms()[0]).not.toBe(rooms[0]);
  });
});

describe("MemoryRoomRepository", () => {
  const repo = new MemoryRoomRepository(
    createSeedRooms().map((r, i) => (i === 0 ? { ...r, status: "REMOVED" as const } : r)),
  );

  it("filters by status", async () => {
    expect(await repo.findAll()).toHaveLength(14);
    expect(await repo.findAll({ status: "AVAILABLE" })).toHaveLength(11); // first room made REMOVED
  });

  it("finds by id and by ids, skipping unknown ones", async () => {
    expect((await repo.findById(rid(2)))?.id).toBe(rid(2));
    expect(await repo.findById("999")).toBeNull();
    expect((await repo.findByIds([rid(3), "999", rid(1)])).map((r) => r.id)).toEqual([
      rid(3),
      rid(1),
    ]);
  });
});
