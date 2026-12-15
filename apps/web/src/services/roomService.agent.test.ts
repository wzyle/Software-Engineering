import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { roomService } from "./roomService";
import { ApiError, BROWSE_BUDGET } from "./searchApi";

const api = vi.hoisted(() => ({
  createSearch: vi.fn(),
  readSearch: vi.fn(),
  readRoom: vi.fn(),
}));

vi.mock("./searchApi", async () => ({
  ...(await vi.importActual("./searchApi")),
  ...api,
}));

const browseKey = "homie-browse-id";
const searchId = "1234567890abcdef12345678";
const id = "65f0c0de0000000000000001";
const otherId = "65f0c0de0000000000000002";
const details = { room: { id, title: "Garden studio" } };
const emptySearch = { searchId, results: [] };

beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: vi.fn((key: string) => saved.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => saved.set(key, value)),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("Normal", () => {
  it("saves a new browse search and returns rooms in search order", async () => {
    api.createSearch.mockResolvedValueOnce({
      searchId,
      results: [{ room: { id: otherId, title: "Loft" } }, { room: details.room }],
    });

    await expect(roomService.listRooms()).resolves.toMatchObject([
      { id: otherId, name: "Loft" },
      { id, name: "Garden studio" },
    ]);
    expect(api.createSearch).toHaveBeenCalledExactlyOnceWith({ budget: BROWSE_BUDGET });
    expect(sessionStorage.getItem(browseKey)).toBe(searchId);
    expect(api.readSearch).not.toHaveBeenCalled();
  });

  it("reads the saved search again after a request finishes", async () => {
    sessionStorage.setItem(browseKey, searchId);
    api.readSearch.mockResolvedValueOnce(emptySearch).mockResolvedValueOnce({
      searchId,
      results: [details],
    });

    await expect(roomService.listRooms()).resolves.toEqual([]);
    await expect(roomService.listRooms()).resolves.toMatchObject([{ id, name: "Garden studio" }]);
    expect(api.readSearch.mock.calls).toEqual([[searchId], [searchId]]);
    expect(api.createSearch).not.toHaveBeenCalled();
  });

  it("shares one pending browse request between simultaneous callers", async () => {
    api.createSearch.mockResolvedValueOnce({ searchId, results: [details] });
    const calls = Promise.all([roomService.listRooms(), roomService.listRooms()]);
    await expect(calls).resolves.toMatchObject([[{ id }], [{ id }]]);
    expect(api.createSearch).toHaveBeenCalledTimes(1);
    expect(api.readSearch).not.toHaveBeenCalled();
  });

  it("returns details with the requested search context", async () => {
    const contextual = { ...details, commutes: [], evaluation: null };
    api.readRoom.mockResolvedValueOnce(contextual);
    await expect(roomService.getRoomDetails(id, searchId)).resolves.toEqual(contextual);
    expect(api.readRoom).toHaveBeenCalledExactlyOnceWith(id, searchId);
  });

  it("loads room details directly without a search", async () => {
    api.readRoom.mockResolvedValueOnce(details);
    await expect(roomService.getRoomDetails(id, null)).resolves.toEqual(details);
    expect(api.readRoom).toHaveBeenCalledExactlyOnceWith(id, null);
  });
});

describe("Boundary (BVA)", () => {
  it.each([0, 1, 23, 25])(
    "rejects a room ID of length %i without a lookup",
    async (length: number) => {
      await expect(roomService.getRoomDetails("0".repeat(length), searchId)).resolves.toBeNull();
      expect(api.readRoom).not.toHaveBeenCalled();
    },
  );

  it.each(["0".repeat(24), "f".repeat(24), "F".repeat(24)])(
    "accepts the 24-digit hexadecimal room ID %s",
    async (roomId: string) => {
      const response = { room: { id: roomId } };
      api.readRoom.mockResolvedValueOnce(response);
      await expect(roomService.getRoomDetails(roomId, null)).resolves.toEqual(response);
      expect(api.readRoom).toHaveBeenCalledExactlyOnceWith(roomId, null);
    },
  );

  it("starts a new search for an empty saved ID and returns zero rooms for no results", async () => {
    sessionStorage.setItem(browseKey, "");
    api.createSearch.mockResolvedValueOnce(emptySearch);
    await expect(roomService.listRooms()).resolves.toEqual([]);
    expect(api.readSearch).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(browseKey)).toBe(searchId);
  });

  it("does not retry a missing room for an empty search ID", async () => {
    api.readRoom.mockRejectedValueOnce(new ApiError(404));
    await expect(roomService.getRoomDetails(id, "")).resolves.toBeNull();
    expect(api.readRoom).toHaveBeenCalledTimes(1);
  });

  it.each([403, 405, 409, 411])("propagates HTTP %i without retrying", async (status: number) => {
    const error = new ApiError(status);
    api.readRoom.mockRejectedValueOnce(error);
    await expect(roomService.getRoomDetails(id, searchId)).rejects.toBe(error);
    expect(api.readRoom).toHaveBeenCalledTimes(1);
  });
});

describe("Errors", () => {
  it.each(["g", "G", "/", ":", " "])(
    "rejects a non-hexadecimal character %j in a room ID",
    async (char: string) => {
      await expect(roomService.getRoomDetails(id.slice(1) + char, null)).resolves.toBeNull();
      expect(api.readRoom).not.toHaveBeenCalled();
    },
  );

  it("replaces a missing saved search with a new browse search", async () => {
    sessionStorage.setItem(browseKey, otherId);
    api.readSearch.mockRejectedValueOnce(new ApiError(404));
    api.createSearch.mockResolvedValueOnce({ searchId, results: [details] });
    await expect(roomService.listRooms()).resolves.toMatchObject([{ id }]);
    expect(api.readSearch).toHaveBeenCalledExactlyOnceWith(otherId);
    expect(api.createSearch).toHaveBeenCalledExactlyOnceWith({ budget: BROWSE_BUDGET });
    expect(sessionStorage.getItem(browseKey)).toBe(searchId);
  });

  it("preserves the saved search when the server fails", async () => {
    sessionStorage.setItem(browseKey, searchId);
    const error = new ApiError(500);
    api.readSearch.mockRejectedValueOnce(error);
    await expect(roomService.listRooms()).rejects.toBe(error);
    expect(api.createSearch).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(browseKey)).toBe(searchId);
  });

  it("allows a fresh attempt after search creation fails", async () => {
    const error = new TypeError("Offline");
    api.createSearch.mockRejectedValueOnce(error).mockResolvedValueOnce(emptySearch);
    await expect(roomService.listRooms()).rejects.toBe(error);
    expect(sessionStorage.getItem(browseKey)).toBeNull();
    await expect(roomService.listRooms()).resolves.toEqual([]);
    expect(api.createSearch).toHaveBeenCalledTimes(2);
  });

  it("retries without the search when the original link returns 404", async () => {
    api.readRoom.mockRejectedValueOnce(new ApiError(404)).mockResolvedValueOnce(details);
    await expect(roomService.getRoomDetails(id, searchId)).resolves.toEqual(details);
    expect(api.readRoom.mock.calls).toEqual([
      [id, searchId],
      [id, null],
    ]);
  });

  it("returns null if the room is still missing without the search", async () => {
    api.readRoom.mockRejectedValue(new ApiError(404));
    await expect(roomService.getRoomDetails(id, searchId)).resolves.toBeNull();
    expect(api.readRoom.mock.calls).toEqual([
      [id, searchId],
      [id, null],
    ]);
  });

  it("reports a rented room without discarding the search and retrying", async () => {
    const error = new ApiError(410);
    api.readRoom.mockRejectedValueOnce(error);
    await expect(roomService.getRoomDetails(id, searchId)).rejects.toBe(error);
    expect(api.readRoom).toHaveBeenCalledExactlyOnceWith(id, searchId);
  });

  it("propagates a network failure during the fallback lookup", async () => {
    const error = new TypeError("Offline");
    api.readRoom.mockRejectedValueOnce(new ApiError(404)).mockRejectedValueOnce(error);
    await expect(roomService.getRoomDetails(id, searchId)).rejects.toBe(error);
    expect(api.readRoom.mock.calls).toEqual([
      [id, searchId],
      [id, null],
    ]);
  });
});
