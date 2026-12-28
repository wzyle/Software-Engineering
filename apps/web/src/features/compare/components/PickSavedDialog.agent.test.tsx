// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Room } from "@/types/room";
import { PickSavedDialog } from "./PickSavedDialog";

const TITLE = "Thêm phòng để so sánh";
const EMPTY_TEXT = "Lượt tìm này chưa có phòng nào.";
const LIMIT_TEXT = "Chỉ so sánh tối đa 4 phòng.";

function makeRoom(id: string, name: string, over: Partial<Room> = {}): Room {
  return {
    id,
    name,
    addr: "12 Lê Lợi",
    district: "Quận 1",
    price: 3800000,
    area: 25,
    dims: "5x5",
    lat: 10,
    lng: 106,
    amen: [],
    fees: { e: null, w: null, i: null, p: null },
    dep: 1,
    pros: "",
    cons: "",
    host: "A",
    phone: "0900000000",
    images: [],
    ...over,
  };
}

const ROOMS: readonly Room[] = [
  makeRoom("r1", "Phòng An"),
  makeRoom("r2", "Phòng Bình", { district: "Quận 5", area: 18, price: 2500000 }),
  makeRoom("r3", "Phòng Chi"),
  makeRoom("r4", "Phòng Dung"),
  makeRoom("r5", "Phòng Giang"),
  makeRoom("r6", "Phòng Hà"),
];

// The callbacks are the only external dependencies: no network, database or clock is used.
const onToggle = vi.fn<(id: string) => void>();
const onClose = vi.fn<() => void>();

function dialog(selectedIds: readonly string[], rooms: readonly Room[] = ROOMS, open = true) {
  return (
    <PickSavedDialog
      open={open}
      rooms={rooms}
      selectedIds={selectedIds}
      onToggle={onToggle}
      onClose={onClose}
    />
  );
}

const box = (name: string) =>
  screen.getByRole<HTMLInputElement>("checkbox", { name: new RegExp(name) });
const boxes = () => screen.queryAllByRole<HTMLInputElement>("checkbox");
const checkedStates = () => boxes().map((input: HTMLInputElement) => input.checked);
const disabledStates = () => boxes().map((input: HTMLInputElement) => input.disabled);

beforeEach(() => {
  onToggle.mockReset();
  onClose.mockReset();
});

afterEach(cleanup);

describe("PickSavedDialog - normal", () => {
  it("shows a titled dialog when open", () => {
    render(dialog([]));
    expect(screen.getByRole("dialog", { name: TITLE })).toBeTruthy();
  });

  it("shows nothing when closed", () => {
    const { container } = render(dialog(["r1"], ROOMS, false));
    expect(container.childElementCount).toBe(0);
  });

  it("shows the name, district, area and monthly price of a room", () => {
    render(dialog([]));
    const text = box("Phòng Bình").closest("label")?.textContent;
    expect(text).toContain("Phòng Bình");
    expect(text).toContain("Quận 5 · 18 m²");
    expect(text).toContain("2.500.000đ");
  });

  it("ticks only the selected rooms and shows how many are selected", () => {
    render(dialog(["r1", "r3"]));
    expect(checkedStates()).toEqual([true, false, true, false, false, false]);
    expect(screen.getByText("Đã chọn 2/4 phòng.")).toBeTruthy();
  });

  it("asks to add an unselected room when it is clicked", () => {
    render(dialog(["r1"]));
    fireEvent.click(box("Phòng Bình"));
    expect(onToggle.mock.calls).toEqual([["r2"]]);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("asks to remove a selected room when it is clicked", () => {
    render(dialog(["r1"]));
    fireEvent.click(box("Phòng An"));
    expect(onToggle.mock.calls).toEqual([["r1"]]);
  });

  it.each(["Xong", "Đóng"])("only closes when %s is clicked", (name: string) => {
    render(dialog(["r1"]));
    fireEvent.click(screen.getByRole("button", { name }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it("closes when Escape is pressed", () => {
    render(dialog([]));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("PickSavedDialog - boundary", () => {
  it("says the search has no rooms when the list is empty", () => {
    render(dialog([], []));
    expect(screen.getByText(EMPTY_TEXT)).toBeTruthy();
    expect(boxes()).toHaveLength(0);
  });

  it("lists a single room without the empty message", () => {
    render(dialog([], ROOMS.slice(0, 1)));
    expect(boxes()).toHaveLength(1);
    expect(screen.queryByText(EMPTY_TEXT)).toBeNull();
  });

  it.each([0, 1, 3])("keeps every room available with %i rooms selected", (count: number) => {
    render(dialog(["r1", "r2", "r3"].slice(0, count)));
    expect(screen.getByText(`Đã chọn ${count}/4 phòng.`)).toBeTruthy();
    expect(disabledStates()).toEqual([false, false, false, false, false, false]);
    expect(screen.queryByText(LIMIT_TEXT)).toBeNull();
  });

  it("disables only the unselected rooms at the limit of four", () => {
    render(dialog(["r1", "r2", "r3", "r4"]));
    expect(screen.getByText("Đã chọn 4/4 phòng.")).toBeTruthy();
    expect(disabledStates()).toEqual([false, false, false, false, true, true]);
    expect(screen.getByText(LIMIT_TEXT)).toBeTruthy();
  });

  it("still lets a selected room be removed at the limit", () => {
    render(dialog(["r1", "r2", "r3", "r4"]));
    fireEvent.click(box("Phòng Dung"));
    expect(onToggle.mock.calls).toEqual([["r4"]]);
  });

  it("makes rooms available again when the selection drops from four to three", () => {
    const { rerender } = render(dialog(["r1", "r2", "r3", "r4"]));
    rerender(dialog(["r1", "r2", "r3"]));
    expect(box("Phòng Giang").disabled).toBe(false);
    expect(screen.queryByText(LIMIT_TEXT)).toBeNull();
  });

  it("shows a price and an area of zero", () => {
    render(dialog([], [makeRoom("r0", "Phòng Không", { price: 0, area: 0 })]));
    expect(screen.getByText("0đ")).toBeTruthy();
    expect(screen.getByText("Quận 1 · 0 m²")).toBeTruthy();
  });
});

describe("PickSavedDialog - errors", () => {
  it("does not add a fifth room when a disabled room is clicked", () => {
    render(dialog(["r1", "r2", "r3", "r4"]));
    // Native click() ignores disabled inputs like a browser does; fireEvent.click bypasses that.
    box("Phòng Giang").click();
    expect(onToggle).not.toHaveBeenCalled();
    expect(box("Phòng Giang").checked).toBe(false);
  });

  it("keeps blocking new rooms when five are already selected", () => {
    render(dialog(["r1", "r2", "r3", "r4", "r5"]));
    expect(disabledStates()).toEqual([false, false, false, false, false, true]);
    expect(screen.getByText(LIMIT_TEXT)).toBeTruthy();
  });

  it("ticks no room when the selected id is not in the search", () => {
    render(dialog(["missing"]));
    expect(checkedStates()).toEqual([false, false, false, false, false, false]);
  });

  it("leaves a room unticked when the parent does not accept the change", () => {
    render(dialog([]));
    fireEvent.click(box("Phòng An"));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(box("Phòng An").checked).toBe(false);
    expect(screen.getByText("Đã chọn 0/4 phòng.")).toBeTruthy();
  });

  it("does not react to Escape while closed", () => {
    render(dialog([], ROOMS, false));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows markup in a room name as plain text", () => {
    const { container } = render(dialog([], [makeRoom("rx", "<img src=x> Phòng")]));
    expect(screen.getByText("<img src=x> Phòng")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });
});
