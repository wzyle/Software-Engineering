import { createElement, type ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SavedRoomsContext, useSavedRooms, type SavedRoomsApi } from "@/hooks/useSavedRooms";

const makeApi = (over: Partial<SavedRoomsApi> = {}): SavedRoomsApi => ({
  token: "tok",
  items: [],
  failed: false,
  reload: vi.fn(),
  isSaved: vi.fn<(roomId: string) => boolean>(() => false),
  toggle: vi.fn(),
  askLogin: vi.fn(),
  ...over,
});

const wrapperFor = (api: SavedRoomsApi | null) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return createElement(SavedRoomsContext.Provider, { value: api }, children);
  };

const MISSING_PROVIDER = "useSavedRooms must be used inside <SavedRoomsProvider>";

describe("useSavedRooms - normal", () => {
  it("returns the api object supplied by the provider", () => {
    const api = makeApi();
    const { result } = renderHook(() => useSavedRooms(), { wrapper: wrapperFor(api) });
    expect(result.current).toBe(api);
  });

  it("exposes the saved items and the session token for a signed-in user", () => {
    const api = makeApi({
      token: "abc",
      items: [
        {
          roomId: "r1",
          title: "Phòng r1",
          status: "AVAILABLE",
          savedAt: "2026-12-14T00:00:00.000Z",
          price: 3_000_000,
          district: "Quận 3",
          area: 20,
          thumbnail: null,
        },
      ],
    });
    const { result } = renderHook(() => useSavedRooms(), { wrapper: wrapperFor(api) });
    expect(result.current.token).toBe("abc");
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items?.[0]?.roomId).toBe("r1");
  });

  it("lets the caller use isSaved, toggle, reload and askLogin from the api", () => {
    const api = makeApi({ isSaved: vi.fn((id: string): boolean => id === "r1") });
    const { result } = renderHook(() => useSavedRooms(), { wrapper: wrapperFor(api) });
    expect(result.current.isSaved("r1")).toBe(true);
    expect(result.current.isSaved("r2")).toBe(false);
    result.current.toggle("r1");
    result.current.reload();
    result.current.askLogin();
    expect(api.toggle).toHaveBeenCalledWith("r1");
    expect(api.reload).toHaveBeenCalledTimes(1);
    expect(api.askLogin).toHaveBeenCalledTimes(1);
  });

  it("uses the innermost provider when providers are nested", () => {
    const outer = makeApi({ token: "outer" });
    const inner = makeApi({ token: "inner" });
    const Wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        SavedRoomsContext.Provider,
        { value: outer },
        createElement(SavedRoomsContext.Provider, { value: inner }, children),
      );
    const { result } = renderHook(() => useSavedRooms(), { wrapper: Wrapper });
    expect(result.current.token).toBe("inner");
  });
});

describe("useSavedRooms - boundary", () => {
  it("accepts an empty saved list and keeps it distinct from null", () => {
    const { result } = renderHook(() => useSavedRooms(), {
      wrapper: wrapperFor(makeApi({ items: [] })),
    });
    expect(result.current.items).toEqual([]);
    expect(result.current.items).not.toBeNull();
  });

  it("accepts null items while loading or signed out", () => {
    const { result } = renderHook(() => useSavedRooms(), {
      wrapper: wrapperFor(makeApi({ items: null })),
    });
    expect(result.current.items).toBeNull();
  });

  it("accepts a null token for a guest", () => {
    const { result } = renderHook(() => useSavedRooms(), {
      wrapper: wrapperFor(makeApi({ token: null })),
    });
    expect(result.current.token).toBeNull();
  });

  it("accepts an empty-string token without treating the context as missing", () => {
    const { result } = renderHook(() => useSavedRooms(), {
      wrapper: wrapperFor(makeApi({ token: "" })),
    });
    expect(result.current.token).toBe("");
  });

  it("passes an empty room id through to isSaved unchanged", () => {
    const isSaved = vi.fn<(roomId: string) => boolean>(() => false);
    const { result } = renderHook(() => useSavedRooms(), {
      wrapper: wrapperFor(makeApi({ isSaved })),
    });
    expect(result.current.isSaved("")).toBe(false);
    expect(isSaved).toHaveBeenCalledWith("");
  });

  it("reports the failed flag both when false and when true", () => {
    const off = renderHook(() => useSavedRooms(), {
      wrapper: wrapperFor(makeApi({ failed: false })),
    });
    const on = renderHook(() => useSavedRooms(), {
      wrapper: wrapperFor(makeApi({ failed: true })),
    });
    expect(off.result.current.failed).toBe(false);
    expect(on.result.current.failed).toBe(true);
  });
});

describe("useSavedRooms - errors", () => {
  it("throws a clear error when used without any provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      expect(() => renderHook(() => useSavedRooms())).toThrow(MISSING_PROVIDER);
    } finally {
      spy.mockRestore();
    }
  });

  it("throws the same error when the provider value is null", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      expect(() => renderHook(() => useSavedRooms(), { wrapper: wrapperFor(null) })).toThrow(
        MISSING_PROVIDER,
      );
    } finally {
      spy.mockRestore();
    }
  });

  it("does not swallow a failure raised by the api's own functions", () => {
    const api = makeApi({
      toggle: vi.fn<(roomId: string) => void>(() => {
        throw new Error("network down");
      }),
    });
    const { result } = renderHook(() => useSavedRooms(), { wrapper: wrapperFor(api) });
    expect(() => result.current.toggle("r1")).toThrow("network down");
  });
});
