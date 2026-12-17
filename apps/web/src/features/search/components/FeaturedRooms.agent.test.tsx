// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Resource } from "@/hooks/useResource";
import type { Room } from "@/types/room";
import { FeaturedRooms } from "./FeaturedRooms";

const FEATURED_COUNT = 6;

const { useRoomsMock } = vi.hoisted(() => ({
  useRoomsMock: vi.fn<() => { resource: Resource<Room[]>; reload: () => void }>(),
}));

vi.mock("@/hooks/useRooms", () => ({
  useRooms: useRoomsMock,
}));

// Stub of the saved-rooms context. Login and the API are covered by SavedRoomsProvider.test.tsx.
vi.mock("@/hooks/useSavedRooms", async () => {
  const { useState } = await import("react");
  return {
    useSavedRooms: () => {
      const [ids, setIds] = useState<readonly string[]>([]);
      return {
        isSaved: (id: string) => ids.includes(id),
        toggle: (id: string) =>
          setIds((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id])),
      };
    },
  };
});

function makeRoom(n: number, patch: Partial<Room> = {}): Room {
  return {
    id: `room-${n}`,
    name: `Room ${n}`,
    addr: `${n} Test Street`,
    district: `Quận ${n}`,
    price: 3_000_000 + n * 100_000,
    area: 20 + n,
    dims: "4x5",
    lat: 10.7,
    lng: 106.6,
    amen: [],
    fees: { e: null, w: null, i: null, p: null },
    dep: 1,
    pros: "",
    cons: "",
    host: "Host",
    phone: "0900000000",
    images: ["https://example.test/a.jpg"],
    ...patch,
  };
}

function makeRooms(count: number): Room[] {
  return Array.from({ length: count }, (_: unknown, i: number) => makeRoom(i + 1));
}

function show(resource: Resource<Room[]>) {
  const reload = vi.fn<() => void>();
  useRoomsMock.mockReturnValue({ resource, reload });
  const view = render(
    <MemoryRouter>
      <FeaturedRooms />
    </MemoryRouter>,
  );
  return { ...view, reload };
}

function ready(count: number) {
  return show({ status: "ready", data: makeRooms(count) });
}

beforeEach(() => {
  useRoomsMock.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("FeaturedRooms - normal", () => {
  it("shows the section heading and the 'view all' link", () => {
    ready(3);
    expect(screen.getByRole("heading", { name: "Phòng nổi bật" })).not.toBeNull();
    expect(screen.getByRole("link", { name: /Xem tất cả/ })).not.toBeNull();
  });

  it("shows one card per room when fewer than six rooms are ready", () => {
    ready(3);
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(screen.getByText(/21 m²/)).not.toBeNull();
  });

  it("marks the grid busy and shows six skeletons while loading", () => {
    const { container } = show({ status: "loading" });
    const grid = container.querySelector('[aria-busy="true"]');
    expect(grid).not.toBeNull();
    expect(grid?.children).toHaveLength(FEATURED_COUNT);
    expect(screen.queryByRole("article")).toBeNull();
  });

  it("shows the error message and a retry button when loading failed", () => {
    show({ status: "error", error: new Error("boom") });
    expect(screen.getByText("Chưa tải được danh sách phòng. Thử lại nhé.")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Tải lại" })).not.toBeNull();
  });

  it("saves a room when its save button is clicked and unsaves it on a second click", () => {
    ready(2);
    expect(screen.getAllByRole("button", { name: "Lưu phòng" })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: "Lưu phòng" })[0] as HTMLElement);
    expect(screen.getAllByRole("button", { name: "Bỏ lưu phòng" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Bỏ lưu phòng" }));
    expect(screen.queryByRole("button", { name: "Bỏ lưu phòng" })).toBeNull();
  });

  it("shows the commute hint on each card", () => {
    ready(2);
    expect(screen.getAllByText("Đặt điểm đến để xem thời gian đi")).toHaveLength(2);
  });

  it("keeps the rooms in the order given (cheapest first)", () => {
    ready(3);
    const cards = screen.getAllByRole("article");
    expect(cards[0]?.textContent).toContain("Quận 1");
    expect(cards[2]?.textContent).toContain("Quận 3");
  });
});

describe("FeaturedRooms - boundary", () => {
  it("shows no cards and no error when the room list is empty", () => {
    show({ status: "ready", data: [] });
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.queryByText("Chưa tải được danh sách phòng. Thử lại nhé.")).toBeNull();
  });

  it("shows one card when exactly one room is ready", () => {
    ready(1);
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("shows five cards when five rooms are ready (max - 1)", () => {
    ready(FEATURED_COUNT - 1);
    expect(screen.getAllByRole("article")).toHaveLength(FEATURED_COUNT - 1);
  });

  it("shows six cards when exactly six rooms are ready (max)", () => {
    ready(FEATURED_COUNT);
    expect(screen.getAllByRole("article")).toHaveLength(FEATURED_COUNT);
  });

  it("shows only six cards when seven rooms are ready (max + 1)", () => {
    ready(FEATURED_COUNT + 1);
    expect(screen.getAllByRole("article")).toHaveLength(FEATURED_COUNT);
    expect(screen.queryByText(/27 m²/)).toBeNull();
  });

  it("shows only the first six cards when many rooms are ready", () => {
    ready(50);
    expect(screen.getAllByRole("article")).toHaveLength(FEATURED_COUNT);
  });

  it("renders a room with price zero and no images without crashing", () => {
    show({ status: "ready", data: [makeRoom(1, { price: 0, images: [] })] });
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });
});

describe("FeaturedRooms - errors", () => {
  it("calls reload once when the retry button is clicked", () => {
    const { reload } = show({ status: "error", error: new Error("network down") });
    fireEvent.click(screen.getByRole("button", { name: "Tải lại" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does not call reload just from rendering", () => {
    const { reload } = show({ status: "error", error: new Error("x") });
    expect(reload).not.toHaveBeenCalled();
  });

  it("shows no room cards and no skeleton busy grid on error", () => {
    const { container } = show({ status: "error", error: "plain string failure" });
    expect(screen.queryByRole("article")).toBeNull();
    expect(container.querySelector("[aria-busy]")).toBeNull();
  });

  it("still shows the heading and 'view all' link when loading failed", () => {
    show({ status: "error", error: new Error("x") });
    expect(screen.getByRole("heading", { name: "Phòng nổi bật" })).not.toBeNull();
    expect(screen.getByRole("link", { name: /Xem tất cả/ })).not.toBeNull();
  });

  it("does not show the error message while loading", () => {
    show({ status: "loading" });
    expect(screen.queryByText("Chưa tải được danh sách phòng. Thử lại nhé.")).toBeNull();
  });

  it("saving one room does not mark the other rooms as saved", () => {
    ready(3);
    fireEvent.click(screen.getAllByRole("button", { name: "Lưu phòng" })[1] as HTMLElement);
    expect(screen.getAllByRole("button", { name: "Bỏ lưu phòng" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Lưu phòng" })).toHaveLength(2);
  });
});
