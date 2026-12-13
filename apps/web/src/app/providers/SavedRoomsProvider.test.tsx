import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SavedRoomsPage } from "@/pages/SavedRoomsPage";
import { compareStore } from "@/services/browserStores";
import { useSavedRooms } from "@/hooks/useSavedRooms";
import { SavedRoomsProvider } from "./SavedRoomsProvider";
import { ToastProvider } from "./ToastProvider";

const item = (roomId: string, status = "AVAILABLE") => ({
  roomId,
  title: `Phòng ${roomId}`,
  status,
  savedAt: "2026-12-14T00:00:00.000Z",
  price: 3_000_000,
  district: "Quận 3",
  area: 20,
  thumbnail: null,
});

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

/** Answers GET with `items` and every change with `changeStatus`. */
function api(items: unknown[], changeStatus = 204) {
  const mock = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === "GET" ? json(200, { items }) : json(changeStatus),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

const methods = (mock: ReturnType<typeof api>) => mock.mock.calls.map(([, init]) => init?.method);

function Heart() {
  const { isSaved, toggle } = useSavedRooms();
  return <button onClick={() => toggle("a")}>{isSaved("a") ? "saved" : "not saved"}</button>;
}

const tree = (token: string | null, page = <Heart />) => (
  <MemoryRouter>
    <ToastProvider>
      <SavedRoomsProvider token={token}>{page}</SavedRoomsProvider>
    </ToastProvider>
  </MemoryRouter>
);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("UC2.9 save room", () => {
  it("asks a guest to log in, then saves once the session arrives", async () => {
    const fetch = api([]);
    const view = render(tree(null));
    fireEvent.click(screen.getByText("not saved"));
    expect(screen.getByText("Đăng nhập để lưu phòng")).toBeDefined();
    expect(fetch).not.toHaveBeenCalled();

    view.rerender(tree("token"));
    expect(await screen.findByText("Đã lưu phòng")).toBeDefined();
    expect(fetch).toHaveBeenCalledWith(
      "/api/v1/me/saved-rooms/a",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({ Authorization: "Bearer token" }),
      }),
    );
  });

  it("keeps the pending room when the guest goes on to log in", async () => {
    const fetch = api([]);
    const view = render(tree(null));
    fireEvent.click(screen.getByText("not saved"));
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    view.rerender(tree("token"));
    expect(await screen.findByText("Đã lưu phòng")).toBeDefined();
    expect(methods(fetch)).toContain("PUT");
  });

  it("forgets the pending room when the guest closes the prompt", async () => {
    const fetch = api([item("b")]);
    const view = render(tree(null));
    fireEvent.click(screen.getByText("not saved"));
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));

    view.rerender(tree("token", <SavedRoomsPage />));
    expect(await screen.findByRole("link", { name: "Phòng b" })).toBeDefined();
    expect(methods(fetch)).not.toContain("PUT");
  });

  it("ignores a response that arrives after another user signed in", async () => {
    let finishSave: (response: Response) => void = () => {};
    const fetch = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === "PUT") return new Promise<Response>((resolve) => (finishSave = resolve));
      const auth = (init?.headers as Record<string, string>).Authorization;
      return Promise.resolve(json(200, { items: auth === "Bearer b" ? [item("z")] : [] }));
    });
    vi.stubGlobal("fetch", fetch);
    const page = (
      <>
        <Heart />
        <SavedRoomsPage />
      </>
    );
    const view = render(tree("a", page));
    await screen.findByText("Bạn chưa lưu phòng nào.");
    fireEvent.click(screen.getByText("not saved"));

    view.rerender(tree("b", page));
    expect(await screen.findByRole("link", { name: "Phòng z" })).toBeDefined();
    const before = fetch.mock.calls.length;
    await act(async () => finishSave(json(204)));

    expect(screen.getByRole("link", { name: "Phòng z" })).toBeDefined();
    expect(screen.queryByText("Đã lưu phòng")).toBeNull();
    expect(fetch.mock.calls.length).toBe(before);
  });

  it("removes a room that is already saved", async () => {
    const fetch = api([item("a")]);
    render(tree("token"));
    fireEvent.click(await screen.findByText("saved"));
    expect(await screen.findByText("Đã bỏ lưu phòng")).toBeDefined();
    expect(methods(fetch)).toContain("DELETE");
  });

  it("says so when the room was rented in the meantime", async () => {
    api([], 410);
    render(tree("token"));
    fireEvent.click(screen.getByText("not saved"));
    expect(await screen.findByText("Phòng này không còn trống.")).toBeDefined();
  });
});

describe("UC2.10 view saved rooms", () => {
  it("lists rooms and marks the ones that are not available", async () => {
    api([item("a"), item("b", "RENTED"), item("c", "REMOVED")]);
    render(tree("token", <SavedRoomsPage />));
    expect(await screen.findAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText("Không còn trống: Đã được thuê")).toBeDefined();
    expect(screen.getByText("Không còn trống: Tin đăng đã gỡ")).toBeDefined();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("reloads the list when the page is opened", async () => {
    api([item("a")]);
    const view = render(tree("token"));
    await screen.findByText("saved");

    api([item("a", "RENTED")]);
    view.rerender(tree("token", <SavedRoomsPage />));
    expect(await screen.findByText("Không còn trống: Đã được thuê")).toBeDefined();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("compares 2 to 4 available rooms picked from the list", async () => {
    api([..."abcde"].map((id) => item(id)).concat(item("f", "RENTED")));
    render(tree("token", <SavedRoomsPage />));
    const boxes = await screen.findAllByRole<HTMLInputElement>("checkbox");
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "So sánh" });
    expect(boxes).toHaveLength(5);

    fireEvent.click(boxes[0]!);
    expect(button.disabled).toBe(true);
    boxes.slice(1, 4).forEach((box) => fireEvent.click(box));
    expect(boxes[4]!.disabled).toBe(true);

    fireEvent.click(button);
    expect(compareStore.getSnapshot()).toEqual(["a", "b", "c", "d"]);
  });

  it("shows an empty state", async () => {
    api([]);
    render(tree("token", <SavedRoomsPage />));
    expect(await screen.findByText("Bạn chưa lưu phòng nào.")).toBeDefined();
  });

  it("offers a retry when the list cannot be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(500)));
    render(tree("token", <SavedRoomsPage />));
    expect(await screen.findByText("Chưa tải được phòng đã lưu.")).toBeDefined();
  });

  it("asks a guest to log in", () => {
    api([]);
    render(tree(null, <SavedRoomsPage />));
    expect(screen.getByText("Đăng nhập để xem phòng đã lưu.")).toBeDefined();
  });
});
