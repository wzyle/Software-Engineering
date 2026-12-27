import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SavedRoomDto } from "@/hooks/useSavedRooms";
import { SavedRoomsPage } from "./SavedRoomsPage";

const mocks = vi.hoisted(() => ({
  api: {} as Record<string, unknown>,
  reload: vi.fn(),
  toggle: vi.fn(),
  askLogin: vi.fn(),
  setCompare: vi.fn(),
}));

vi.mock("@/hooks/useSavedRooms", () => ({ useSavedRooms: () => mocks.api }));
vi.mock("@/services/browserStores", () => ({
  MAX_COMPARE_ROOMS: 4,
  compareStore: { set: mocks.setCompare },
}));

function room(id: string, over: Partial<SavedRoomDto> = {}): SavedRoomDto {
  return {
    roomId: id,
    title: `Phòng ${id}`,
    status: "AVAILABLE",
    savedAt: "2026-12-14T00:00:00.000Z",
    price: 3_000_000,
    district: "Quận 1",
    area: 20,
    thumbnail: null,
    ...over,
  };
}

function setup(state: {
  token?: string | null;
  items?: readonly SavedRoomDto[] | null;
  failed?: boolean;
}) {
  mocks.api = {
    token: "t",
    items: null,
    failed: false,
    reload: mocks.reload,
    toggle: mocks.toggle,
    askLogin: mocks.askLogin,
    isSaved: () => true,
    ...state,
  };
  function Where() {
    return <div data-testid="where">{useLocation().pathname}</div>;
  }
  return render(
    <MemoryRouter initialEntries={["/saved"]}>
      <Routes>
        <Route path="/saved" element={<SavedRoomsPage />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

const rooms = (n: number): SavedRoomDto[] =>
  Array.from({ length: n }, (_, i: number) => room(`r${i + 1}`));
const box = (id: string) => screen.getByRole("checkbox", { name: new RegExp(`Phòng ${id}`) });
const compareBtn = () => screen.getByRole("button", { name: /So sánh/ }) as HTMLButtonElement;

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("SavedRoomsPage - normal", () => {
  it("reloads the saved list when the page opens", () => {
    setup({ items: rooms(1) });
    expect(mocks.reload).toHaveBeenCalled();
  });

  it("shows a saved available room with a link to its details", () => {
    setup({ items: [room("r1")] });
    const link = screen.getByRole("link", { name: "Phòng r1" });
    expect(link.getAttribute("href")).toContain("/phong/r1");
    expect(screen.getByText(/20 m² · Quận 1/)).toBeTruthy();
  });

  it("shows a rented room as unavailable without a link or checkbox", () => {
    setup({ items: [room("r1", { status: "RENTED" })] });
    expect(screen.getByText("Không còn trống: Đã được thuê")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Phòng r1" })).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("shows a removed room as unavailable", () => {
    setup({ items: [room("r1", { status: "REMOVED" })] });
    expect(screen.getByText("Không còn trống: Tin đăng đã gỡ")).toBeTruthy();
  });

  it("asks a guest to log in", () => {
    setup({ token: null, items: null });
    fireEvent.click(screen.getByRole("button", { name: /Đăng nhập/ }));
    expect(screen.getByText("Đăng nhập để xem phòng đã lưu.")).toBeTruthy();
    expect(mocks.askLogin).toHaveBeenCalledTimes(1);
  });

  it("shows loading placeholders while the list is loading", () => {
    const { container } = setup({ items: null });
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("unsaves a room through the remove button", () => {
    setup({ items: [room("r1")] });
    fireEvent.click(screen.getByRole("button", { name: "Bỏ lưu Phòng r1" }));
    expect(mocks.toggle).toHaveBeenCalledWith("r1");
  });

  it("compares two picked rooms and goes to the compare page", () => {
    setup({ items: rooms(3) });
    fireEvent.click(box("r1"));
    fireEvent.click(box("r3"));
    fireEvent.click(compareBtn());
    expect(mocks.setCompare).toHaveBeenCalledWith(["r1", "r3"]);
    expect(screen.getByTestId("where").textContent).toBe("/so-sanh");
  });

  it("unpicks a room when its checkbox is clicked again", () => {
    setup({ items: rooms(2) });
    fireEvent.click(box("r1"));
    fireEvent.click(box("r1"));
    expect(screen.getByText(/Đã chọn 0\./)).toBeTruthy();
  });
});

describe("SavedRoomsPage - boundary", () => {
  it("shows the empty state for zero saved rooms and goes to search", () => {
    setup({ items: [] });
    expect(screen.getByText("Bạn chưa lưu phòng nào.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Tìm phòng/ }));
    expect(screen.getByTestId("where").textContent).toBe("/tim-phong");
  });

  it("disables compare with 0 picked rooms", () => {
    setup({ items: rooms(2) });
    expect(compareBtn().disabled).toBe(true);
  });

  it("disables compare with 1 picked room (min - 1)", () => {
    setup({ items: rooms(2) });
    fireEvent.click(box("r1"));
    expect(compareBtn().disabled).toBe(true);
  });

  it("enables compare with exactly 2 picked rooms (min)", () => {
    setup({ items: rooms(2) });
    fireEvent.click(box("r1"));
    fireEvent.click(box("r2"));
    expect(compareBtn().disabled).toBe(false);
  });

  it("allows 4 picked rooms (max) and blocks a 5th", () => {
    setup({ items: rooms(5) });
    for (const id of ["r1", "r2", "r3", "r4"]) fireEvent.click(box(id));
    expect(screen.getByText(/Đã chọn 4\./)).toBeTruthy();
    expect((box("r5") as HTMLInputElement).disabled).toBe(true);
    expect((box("r1") as HTMLInputElement).disabled).toBe(false);
  });

  it("does not block the 4th pick (max - 1 picked)", () => {
    setup({ items: rooms(5) });
    for (const id of ["r1", "r2", "r3"]) fireEvent.click(box(id));
    expect((box("r4") as HTMLInputElement).disabled).toBe(false);
  });

  it("states the pick range 2 to 4", () => {
    setup({ items: rooms(1) });
    expect(screen.getByText(/Chọn 2 đến 4 phòng/)).toBeTruthy();
  });
});

describe("SavedRoomsPage - errors", () => {
  it("shows an error with a retry button when loading failed", () => {
    setup({ failed: true, items: null });
    expect(screen.getByText("Chưa tải được phòng đã lưu.")).toBeTruthy();
    mocks.reload.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /Thử lại/ }));
    expect(mocks.reload).toHaveBeenCalled();
  });

  it("shows the failure instead of stale items", () => {
    setup({ failed: true, items: rooms(2) });
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByText("Chưa tải được phòng đã lưu.")).toBeTruthy();
  });

  it("shows the login prompt for a guest even if the load failed", () => {
    setup({ token: null, failed: true, items: null });
    expect(screen.getByText("Đăng nhập để xem phòng đã lưu.")).toBeTruthy();
  });

  it("drops a picked room that became rented after a reload", () => {
    const view = setup({ items: rooms(2) });
    fireEvent.click(box("r1"));
    fireEvent.click(box("r2"));
    mocks.api = { ...mocks.api, items: [room("r1"), room("r2", { status: "RENTED" })] };
    view.rerender(
      <MemoryRouter initialEntries={["/saved"]}>
        <Routes>
          <Route path="/saved" element={<SavedRoomsPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/Đã chọn 1\./)).toBeTruthy();
    expect(compareBtn().disabled).toBe(true);
  });

  it("does not store a comparison when the compare button is disabled", () => {
    setup({ items: rooms(2) });
    fireEvent.click(compareBtn());
    expect(mocks.setCompare).not.toHaveBeenCalled();
  });
});
