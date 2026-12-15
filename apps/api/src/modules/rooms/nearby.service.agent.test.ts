import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../common/errors.js";
import type { LatLng } from "../../domain/room.js";
import type { NearbyClient, NearbyPlace } from "../../infrastructure/clients/overpass.client.js";
import { NearbyService } from "./nearby.service.js";
import type { RoomService } from "./room.service.js";

const location = { lat: 10.75, lng: 106.7 };

function place(distanceMeters: number, category: NearbyPlace["category"] = "gym"): NearbyPlace {
  const name = category + distanceMeters;
  return { id: "node/" + distanceMeters, name, category, distanceMeters };
}

function setup(enabled = true) {
  const getDetails = vi
    .fn<(id: string, search: string | undefined) => Promise<{ room: LatLng }>>()
    .mockResolvedValue({ room: location });
  const rooms = { getDetails } as unknown as RoomService;
  const find = vi.fn<NearbyClient["find"]>().mockResolvedValue([]);
  const now = vi.fn(() => new Date(0));
  const service = new NearbyService(rooms, enabled ? { find } : undefined, now);
  return { service, getDetails, find, now };
}

describe("Normal", () => {
  it("looks up the room without a search and returns places in distance order", async () => {
    const { service, getDetails, find } = setup();
    const items = [place(25, "food"), place(75), place(300, "supermarket")];
    find.mockResolvedValue(items);
    await expect(service.forRoom("room-a")).resolves.toEqual({ radiusMeters: 1000, items });
    expect(getDetails).toHaveBeenCalledWith("room-a", undefined);
    expect(find).toHaveBeenCalledWith(location);
  });

  it("keeps the closest three in each category even when categories alternate", async () => {
    const { service, find } = setup();
    const group = (start: number) => [
      place(start, "food"),
      place(start + 1),
      place(start + 2, "supermarket"),
    ];
    const closest = [...group(10), ...group(20), ...group(30)];
    find.mockResolvedValue([...closest, ...group(40)]);
    await expect(service.forRoom("a")).resolves.toEqual({ radiusMeters: 1000, items: closest });
  });

  it("shares one pending lookup and its cached result across rooms at the same location", async () => {
    const { service, find, getDetails } = setup();
    find.mockResolvedValue([place(50)]);
    const expected = { radiusMeters: 1000, items: [place(50)] };
    await expect(Promise.all([service.forRoom("a"), service.forRoom("b")])).resolves.toEqual([
      expected,
      expected,
    ]);
    await expect(service.forRoom("c")).resolves.toEqual(expected);
    expect(find).toHaveBeenCalledTimes(1);
    expect(getDetails).toHaveBeenCalledTimes(3);
  });

  it("keeps concurrent lookups separate when either coordinate changes", async () => {
    const { service, getDetails, find } = setup();
    getDetails
      .mockResolvedValueOnce({ room: location })
      .mockResolvedValueOnce({ room: { ...location, lat: 11 } })
      .mockResolvedValueOnce({ room: { ...location, lng: 107 } });
    find.mockResolvedValueOnce([place(10)]).mockResolvedValueOnce([place(20)]);
    await expect(
      Promise.all([service.forRoom("a"), service.forRoom("b"), service.forRoom("c")]),
    ).resolves.toEqual([
      { radiusMeters: 1000, items: [place(10)] },
      { radiusMeters: 1000, items: [place(20)] },
      { radiusMeters: 1000, items: [] },
    ]);
    expect(find).toHaveBeenCalledTimes(3);
  });
});

describe("Boundary (BVA)", () => {
  it("caches an empty neighborhood even at zero latitude and longitude", async () => {
    const { service, getDetails, find } = setup();
    getDetails.mockResolvedValue({ room: { lat: 0, lng: 0 } });
    const empty = { radiusMeters: 1000, items: [] };
    await expect(service.forRoom("a")).resolves.toEqual(empty);
    await expect(service.forRoom("a")).resolves.toEqual(empty);
    expect(find).toHaveBeenCalledWith({ lat: 0, lng: 0 });
    expect(find).toHaveBeenCalledTimes(1);
  });

  it.each([
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 3],
  ])("from %i gyms it returns the nearest %i", async (count: number, kept: number) => {
    const { service, find } = setup();
    const gyms = [place(0), place(998), place(999), place(1000)];
    find.mockResolvedValue(gyms.slice(0, count));
    await expect(service.forRoom("a")).resolves.toEqual({
      radiusMeters: 1000,
      items: gyms.slice(0, kept),
    });
  });

  it.each([1, 2, 99, 100])(
    "forwards a valid room ID of length %i unchanged",
    async (size: number) => {
      const { service, getDetails, find } = setup();
      const id = "x".repeat(size);
      find.mockResolvedValue([place(0), place(999), place(1000)]);
      await expect(service.forRoom(id)).resolves.toEqual({
        radiusMeters: 1000,
        items: [place(0), place(999), place(1000)],
      });
      expect(getDetails).toHaveBeenCalledWith(id, undefined);
    },
  );

  it.each([
    [0, 1],
    [1, 1],
    [3_599_999, 1],
    [3_600_000, 2],
    [3_600_001, 2],
  ])(
    "after %i milliseconds the client has received %i requests",
    async (age: number, calls: number) => {
      const { service, now, find } = setup();
      find.mockResolvedValueOnce([place(10)]).mockResolvedValue([place(20)]);
      await service.forRoom("a");
      now.mockReturnValue(new Date(age));
      await expect(service.forRoom("a")).resolves.toEqual({
        radiusMeters: 1000,
        items: [place(calls === 1 ? 10 : 20)],
      });
      expect(find).toHaveBeenCalledTimes(calls);
    },
  );

  it("retains 499 and 500 locations and evicts the oldest on insertion 501", async () => {
    const { service, getDetails, find } = setup();
    getDetails.mockImplementation(async (id: string) => ({
      room: { lat: 0, lng: Number(id) / 100 },
    }));
    find.mockImplementation(async (point: LatLng) => [place(Math.round(point.lng * 100))]);
    for (let i = 0; i < 499; i++) await service.forRoom(String(i));
    await service.forRoom("0");
    expect(find).toHaveBeenCalledTimes(499);
    await service.forRoom("499");
    await service.forRoom("0");
    expect(find).toHaveBeenCalledTimes(500);
    await service.forRoom("500");
    await service.forRoom("1");
    await service.forRoom("500");
    expect(find).toHaveBeenCalledTimes(501);
    await expect(service.forRoom("0")).resolves.toEqual({ radiusMeters: 1000, items: [place(0)] });
    expect(find).toHaveBeenCalledTimes(502);
  });
});

describe("Errors", () => {
  it.each([0, 101])("propagates a rejected room ID of length %i", async (size: number) => {
    const { service, getDetails, find } = setup();
    const error = AppError.validation("Invalid room ID");
    getDetails.mockRejectedValue(error);
    await expect(service.forRoom("x".repeat(size))).rejects.toBe(error);
    expect(find).not.toHaveBeenCalled();
  });

  it.each([
    AppError.notFound("Missing"),
    AppError.roomRented("Rented"),
    new Error("Database offline"),
  ])("preserves the room lookup error even with cached places: $message", async (error: Error) => {
    const { service, getDetails, find } = setup();
    await service.forRoom("a");
    getDetails.mockRejectedValue(error);
    await expect(service.forRoom("a")).rejects.toBe(error);
    expect(find).toHaveBeenCalledTimes(1);
  });

  it("reports an unavailable service when the client is disabled", async () => {
    const { service } = setup(false);
    await expect(service.forRoom("a")).rejects.toMatchObject({
      status: 503,
      code: "NEARBY_UNAVAILABLE",
    });
  });

  it("reports a shared failure to both callers and retries successfully", async () => {
    const { service, find } = setup();
    find.mockRejectedValueOnce(new Error("Timeout")).mockResolvedValue([place(15)]);
    const unavailable = { status: 503, code: "NEARBY_UNAVAILABLE" };
    await Promise.all([
      expect(service.forRoom("a")).rejects.toMatchObject(unavailable),
      expect(service.forRoom("b")).rejects.toMatchObject(unavailable),
    ]);
    expect(find).toHaveBeenCalledTimes(1);
    await expect(service.forRoom("a")).resolves.toEqual({ radiusMeters: 1000, items: [place(15)] });
    expect(find).toHaveBeenCalledTimes(2);
  });
});
