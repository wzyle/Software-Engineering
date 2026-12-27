import { act, cleanup, render } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastContext } from "@/hooks/useToast";
import { useSavedRooms, type SavedRoomDto, type SavedRoomsApi } from "@/hooks/useSavedRooms";
import { ApiError } from "@/lib/apiError";
import { SavedRoomsProvider } from "./SavedRoomsProvider";

const mocks = vi.hoisted(() => ({
  listSavedRooms: vi.fn(),
  removeSavedRoom: vi.fn(),
  saveRoom: vi.fn(),
}));

vi.mock("@/services/searchApi", async () => {
  const { ApiError: RealApiError } = await import("@/lib/apiError");
  return {
    ApiError: RealApiError,
    listSavedRooms: mocks.listSavedRooms,
    removeSavedRoom: mocks.removeSavedRoom,
    saveRoom: mocks.saveRoom,
  };
});

// The dialog is not under test: expose its props so the guest flow can be driven.
const dialog = vi.hoisted(() => ({
  props: { open: false, onProceed: () => {}, onClose: () => {} },
}));
vi.mock("@/components/rooms/LoginRequiredDialog", () => ({
  LoginRequiredDialog: (props: { open: boolean; onProceed: () => void; onClose: () => void }) => {
    dialog.props = props;
    return null;
  },
}));

const NOT_AVAILABLE = "Phòng này không còn trống.";
const GENERIC_FAILURE = "Chưa cập nhật được phòng đã lưu. Thử lại nhé.";

const room = (roomId: string): SavedRoomDto =>
  ({
    roomId,
    title: `Phòng ${roomId}`,
    status: "AVAILABLE",
    savedAt: "2026-12-14T00:00:00.000Z",
    price: 3_000_000,
    district: "Quận 3",
    area: 20,
    thumbnail: null,
  }) as SavedRoomDto;

let api: SavedRoomsApi;
const notify = vi.fn<(message: string) => void>();

function Probe(): null {
  const value = useSavedRooms();
  useEffect(() => {
    api = value;
  });
  return null;
}

const tree = (token: string | null): ReactNode => (
  <ToastContext.Provider value={{ notify }}>
    <SavedRoomsProvider token={token}>
      <Probe />
    </SavedRoomsProvider>
  </ToastContext.Provider>
);

/** Lets pending promises and effects settle. */
const flush = () => act(async () => {});

async function mount(token: string | null) {
  const view = render(tree(token));
  await flush();
  return view;
}

beforeEach(() => {
  mocks.listSavedRooms.mockReset().mockResolvedValue({ items: [] });
  mocks.saveRoom.mockReset().mockResolvedValue(undefined);
  mocks.removeSavedRoom.mockReset().mockResolvedValue(undefined);
  notify.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("SavedRoomsProvider normal use", () => {
  it("loads the saved rooms of a signed-in user", async () => {
    mocks.listSavedRooms.mockResolvedValue({ items: [room("a"), room("b")] });
    await mount("tok");
    expect(mocks.listSavedRooms).toHaveBeenCalledWith("tok");
    expect(api.items).toHaveLength(2);
    expect(api.failed).toBe(false);
    expect(api.token).toBe("tok");
  });

  it("reports a room as saved only when it is in the list", async () => {
    mocks.listSavedRooms.mockResolvedValue({ items: [room("a")] });
    await mount("tok");
    expect(api.isSaved("a")).toBe(true);
    expect(api.isSaved("b")).toBe(false);
  });

  it("saves a room that is not saved yet, tells the user and reloads the list", async () => {
    await mount("tok");
    mocks.listSavedRooms.mockResolvedValue({ items: [room("a")] });
    await act(async () => api.toggle("a"));
    expect(mocks.saveRoom).toHaveBeenCalledWith("tok", "a");
    expect(mocks.removeSavedRoom).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith("Đã lưu phòng");
    expect(api.isSaved("a")).toBe(true);
  });

  it("removes a room that is already saved and tells the user", async () => {
    mocks.listSavedRooms.mockResolvedValue({ items: [room("a")] });
    await mount("tok");
    mocks.listSavedRooms.mockResolvedValue({ items: [] });
    await act(async () => api.toggle("a"));
    expect(mocks.removeSavedRoom).toHaveBeenCalledWith("tok", "a");
    expect(mocks.saveRoom).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith("Đã bỏ lưu phòng");
    expect(api.isSaved("a")).toBe(false);
  });

  it("asks a guest to log in instead of calling the server", async () => {
    await mount(null);
    await act(async () => api.toggle("a"));
    expect(dialog.props.open).toBe(true);
    expect(mocks.saveRoom).not.toHaveBeenCalled();
    expect(mocks.listSavedRooms).not.toHaveBeenCalled();
    expect(api.items).toBeNull();
  });

  it("saves the room the guest picked once a session arrives", async () => {
    const view = await mount(null);
    await act(async () => api.toggle("a"));
    view.rerender(tree("tok"));
    await flush();
    expect(mocks.saveRoom).toHaveBeenCalledWith("tok", "a");
    expect(notify).toHaveBeenCalledWith("Đã lưu phòng");
  });

  it("opens the login dialog on askLogin", async () => {
    await mount(null);
    await act(async () => api.askLogin());
    expect(dialog.props.open).toBe(true);
  });

  it("reload fetches the list again", async () => {
    await mount("tok");
    await act(async () => api.reload());
    expect(mocks.listSavedRooms).toHaveBeenCalledTimes(2);
  });
});

describe("SavedRoomsProvider boundaries", () => {
  it("treats an empty list as loaded and not failed", async () => {
    await mount("tok");
    expect(api.items).toEqual([]);
    expect(api.failed).toBe(false);
  });

  it("reports an empty room id as not saved", async () => {
    mocks.listSavedRooms.mockResolvedValue({ items: [room("a")] });
    await mount("tok");
    expect(api.isSaved("")).toBe(false);
  });

  it("treats an empty token like a guest", async () => {
    await mount("");
    expect(mocks.listSavedRooms).not.toHaveBeenCalled();
    await act(async () => api.toggle("a"));
    expect(dialog.props.open).toBe(true);
    expect(mocks.saveRoom).not.toHaveBeenCalled();
  });

  it("shows no items before the first load finishes", () => {
    mocks.listSavedRooms.mockReturnValue(new Promise(() => {}));
    render(tree("tok"));
    expect(api.items).toBeNull();
    expect(api.failed).toBe(false);
  });

  it("does not show the list of another session while the new one loads", async () => {
    mocks.listSavedRooms.mockResolvedValueOnce({ items: [room("a")] });
    const view = await mount("one");
    mocks.listSavedRooms.mockReturnValue(new Promise(() => {}));
    view.rerender(tree("two"));
    expect(api.items).toBeNull();
  });

  it("ignores a second toggle of the same room while the first is running", async () => {
    let finish: () => void = () => {};
    mocks.saveRoom.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await mount("tok");
    await act(async () => {
      api.toggle("a");
      api.toggle("a");
    });
    expect(mocks.saveRoom).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  it("allows saving two different rooms at the same time", async () => {
    mocks.saveRoom.mockReturnValue(new Promise<void>(() => {}));
    await mount("tok");
    await act(async () => {
      api.toggle("a");
      api.toggle("b");
    });
    expect(mocks.saveRoom).toHaveBeenCalledTimes(2);
  });

  it("allows saving the same room again after the first attempt finished", async () => {
    await mount("tok");
    await act(async () => api.toggle("a"));
    await act(async () => api.toggle("a"));
    expect(mocks.saveRoom).toHaveBeenCalledTimes(2);
  });

  it.each([403, 409, 500])("shows the generic message for HTTP %i", async (status: number) => {
    mocks.saveRoom.mockRejectedValue(new ApiError(status));
    await mount("tok");
    await act(async () => api.toggle("a"));
    expect(notify).toHaveBeenCalledWith(GENERIC_FAILURE);
  });

  it.each([404, 410])("says the room is gone for HTTP %i", async (status: number) => {
    mocks.saveRoom.mockRejectedValue(new ApiError(status));
    await mount("tok");
    await act(async () => api.toggle("a"));
    expect(notify).toHaveBeenCalledWith(NOT_AVAILABLE);
  });
});

describe("SavedRoomsProvider errors", () => {
  it("marks the list as failed with no items when loading fails", async () => {
    mocks.listSavedRooms.mockRejectedValue(new ApiError(500));
    await mount("tok");
    expect(api.failed).toBe(true);
    expect(api.items).toBeNull();
  });

  it("recovers when reload succeeds after a failure", async () => {
    mocks.listSavedRooms.mockRejectedValueOnce(new Error("offline"));
    await mount("tok");
    mocks.listSavedRooms.mockResolvedValue({ items: [room("a")] });
    await act(async () => api.reload());
    expect(api.failed).toBe(false);
    expect(api.isSaved("a")).toBe(true);
  });

  it("shows the generic message when the network fails", async () => {
    mocks.saveRoom.mockRejectedValue(new TypeError("Failed to fetch"));
    await mount("tok");
    await act(async () => api.toggle("a"));
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(GENERIC_FAILURE);
  });

  it("shows the generic message when removing fails", async () => {
    mocks.listSavedRooms.mockResolvedValue({ items: [room("a")] });
    mocks.removeSavedRoom.mockRejectedValue(new ApiError(500));
    await mount("tok");
    await act(async () => api.toggle("a"));
    expect(notify).toHaveBeenCalledWith(GENERIC_FAILURE);
    expect(api.isSaved("a")).toBe(true);
  });

  it("does not reload the list after a failed save", async () => {
    await mount("tok");
    mocks.saveRoom.mockRejectedValue(new ApiError(500));
    await act(async () => api.toggle("a"));
    expect(mocks.listSavedRooms).toHaveBeenCalledTimes(1);
  });

  it("allows a retry after a failed save", async () => {
    mocks.saveRoom.mockRejectedValueOnce(new ApiError(500));
    await mount("tok");
    await act(async () => api.toggle("a"));
    await act(async () => api.toggle("a"));
    expect(mocks.saveRoom).toHaveBeenCalledTimes(2);
    expect(notify).toHaveBeenLastCalledWith("Đã lưu phòng");
  });

  it("drops a list answer that arrives after the user signed out", async () => {
    let answer: (value: { items: SavedRoomDto[] }) => void = () => {};
    mocks.listSavedRooms.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const view = render(tree("tok"));
    view.rerender(tree(null));
    await act(async () => answer({ items: [room("a")] }));
    expect(api.items).toBeNull();
  });

  it("drops a list failure that arrives after the user signed out", async () => {
    let fail: (reason: Error) => void = () => {};
    mocks.listSavedRooms.mockReturnValue(new Promise((_resolve, reject) => (fail = reject)));
    const view = render(tree("tok"));
    view.rerender(tree(null));
    await act(async () => fail(new Error("late")));
    expect(api.failed).toBe(false);
  });

  it("keeps the newest list when an older request answers last", async () => {
    let answerOld: (value: { items: SavedRoomDto[] }) => void = () => {};
    mocks.listSavedRooms.mockReturnValueOnce(new Promise((resolve) => (answerOld = resolve)));
    await mount("tok");
    mocks.listSavedRooms.mockResolvedValue({ items: [room("new")] });
    await act(async () => api.reload());
    await act(async () => answerOld({ items: [room("old")] }));
    expect(api.isSaved("new")).toBe(true);
    expect(api.isSaved("old")).toBe(false);
  });

  it("does not announce a save that finishes after the user signed out", async () => {
    let finish: () => void = () => {};
    mocks.saveRoom.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const view = await mount("tok");
    await act(async () => api.toggle("a"));
    view.rerender(tree(null));
    await act(async () => finish());
    expect(notify).not.toHaveBeenCalled();
  });

  it("does not announce a failure that arrives after the user signed out", async () => {
    let fail: (reason: Error) => void = () => {};
    mocks.saveRoom.mockReturnValue(new Promise<void>((_resolve, reject) => (fail = reject)));
    const view = await mount("tok");
    await act(async () => api.toggle("a"));
    view.rerender(tree(null));
    await act(async () => fail(new ApiError(500)));
    expect(notify).not.toHaveBeenCalled();
  });

  it("forgets the pending room when the guest closes the prompt", async () => {
    const view = await mount(null);
    await act(async () => api.toggle("a"));
    await act(async () => dialog.props.onClose());
    expect(dialog.props.open).toBe(false);
    view.rerender(tree("tok"));
    await flush();
    expect(mocks.saveRoom).not.toHaveBeenCalled();
  });

  it("keeps the pending room when the guest chooses to log in", async () => {
    const view = await mount(null);
    await act(async () => api.toggle("a"));
    await act(async () => dialog.props.onProceed());
    expect(dialog.props.open).toBe(false);
    view.rerender(tree("tok"));
    await flush();
    expect(mocks.saveRoom).toHaveBeenCalledWith("tok", "a");
  });

  it("throws a clear error when the hook is used outside the provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(
      "useSavedRooms must be used inside <SavedRoomsProvider>",
    );
    spy.mockRestore();
  });
});
