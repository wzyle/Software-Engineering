// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Room } from "@/types/room";
import { CompareBar } from "./CompareBar";

const LIMIT = 4;

function makeRoom(n: number, patch: Partial<Room> = {}): Room {
  return {
    id: `room-${n}`,
    name: `Room ${n}`,
    addr: `${n} Test Street`,
    district: `Quận ${n}`,
    price: 3_800_000,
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

function show(rooms: readonly Room[]) {
  const onRemove = vi.fn<(id: string) => void>();
  const onClear = vi.fn<() => void>();
  const onView = vi.fn<() => void>();
  const view = render(
    <CompareBar rooms={rooms} onRemove={onRemove} onClear={onClear} onView={onView} />,
  );
  return { ...view, onRemove, onClear, onView };
}

function viewButton(): HTMLButtonElement {
  return screen.getByRole("button", { name: "Xem so sánh" }) as HTMLButtonElement;
}

afterEach(() => {
  cleanup();
});

describe("CompareBar - normal", () => {
  it("shows the region with the picked-rooms title and count", () => {
    show(makeRooms(2));
    expect(screen.getByRole("region", { name: "Phòng đang so sánh" })).not.toBeNull();
    expect(screen.getByText("So sánh phòng")).not.toBeNull();
    expect(screen.getByText(`2/${LIMIT} phòng`)).not.toBeNull();
  });

  it("shows price, area and district of each picked room", () => {
    show([makeRoom(1, { price: 3_800_000, area: 25, district: "Quận 10" })]);
    expect(screen.getByText(/3[.,\s]800[.,\s]000\s?đ/)).not.toBeNull();
    expect(screen.getByText(/25 m² · Quận 10/)).not.toBeNull();
  });

  it("fills the remaining slots with 'Thêm phòng' placeholders", () => {
    show(makeRooms(2));
    expect(screen.getAllByText("Thêm phòng")).toHaveLength(LIMIT - 2);
  });

  it("calls onRemove with the room id when its remove button is clicked", () => {
    const { onRemove } = show(makeRooms(3));
    fireEvent.click(screen.getByRole("button", { name: "Bỏ phòng Quận 2 khỏi so sánh" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith("room-2");
  });

  it("calls onClear when 'Bỏ chọn' is clicked", () => {
    const { onClear } = show(makeRooms(2));
    fireEvent.click(screen.getByRole("button", { name: "Bỏ chọn" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("calls onView when 'Xem so sánh' is clicked with enough rooms", () => {
    const { onView } = show(makeRooms(3));
    fireEvent.click(viewButton());
    expect(onView).toHaveBeenCalledTimes(1);
  });
});

describe("CompareBar - boundary", () => {
  it("renders nothing when there are no rooms", () => {
    const { container } = show([]);
    expect(container.firstChild).toBeNull();
  });

  it("shows one room with three placeholders and a disabled view button", () => {
    show(makeRooms(1));
    expect(screen.getByText(`1/${LIMIT} phòng`)).not.toBeNull();
    expect(screen.getAllByText("Thêm phòng")).toHaveLength(LIMIT - 1);
    expect(viewButton().disabled).toBe(true);
  });

  it("enables the view button at exactly two rooms", () => {
    show(makeRooms(2));
    expect(viewButton().disabled).toBe(false);
  });

  it("shows three rooms with one placeholder", () => {
    show(makeRooms(3));
    expect(screen.getAllByText("Thêm phòng")).toHaveLength(1);
  });

  it("shows four rooms (the limit) with no placeholder", () => {
    show(makeRooms(LIMIT));
    expect(screen.queryByText("Thêm phòng")).toBeNull();
    expect(screen.getAllByRole("button", { name: /khỏi so sánh/ })).toHaveLength(LIMIT);
  });

  it("never shows more than four room slots when given five rooms", () => {
    show(makeRooms(LIMIT + 1));
    expect(screen.getAllByRole("button", { name: /khỏi so sánh/ }).length).toBeLessThanOrEqual(
      LIMIT,
    );
  });

  it("shows a free room with price zero without crashing", () => {
    show([makeRoom(1, { price: 0 }), makeRoom(2)]);
    expect(screen.getByText(/^0\s?đ$/)).not.toBeNull();
  });
});

describe("CompareBar - errors", () => {
  it("does not call onView when the disabled view button is clicked", () => {
    const { onView } = show(makeRooms(1));
    fireEvent.click(viewButton());
    expect(onView).not.toHaveBeenCalled();
  });

  it("does not call any callback just from rendering", () => {
    const { onRemove, onClear, onView } = show(makeRooms(2));
    expect(onRemove).not.toHaveBeenCalled();
    expect(onClear).not.toHaveBeenCalled();
    expect(onView).not.toHaveBeenCalled();
  });

  it("still renders a room that has no images", () => {
    show([makeRoom(1, { images: [] }), makeRoom(2)]);
    expect(screen.getByText(/21 m² · Quận 1/)).not.toBeNull();
  });

  it("only removes the clicked room, not the others", () => {
    const { onRemove } = show(makeRooms(3));
    fireEvent.click(screen.getByRole("button", { name: "Bỏ phòng Quận 3 khỏi so sánh" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).not.toHaveBeenCalledWith("room-1");
  });

  it("does not call onClear when only the view button is clicked", () => {
    const { onClear } = show(makeRooms(2));
    fireEvent.click(viewButton());
    expect(onClear).not.toHaveBeenCalled();
  });
});
