// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DestinationCommute } from "@/services/searchApi";
import type { Evaluation } from "@/types/preferences";
import type { Room } from "@/types/room";
import { RoomColumn } from "./RoomColumn";
import styles from "./RoomColumn.module.css";
import type { ViewMode } from "./ViewModeSwitch";

type Props = ComponentProps<typeof RoomColumn>;

const NO_DESTINATION = "Chưa đặt điểm đến";
const NOT_LISTED = "(tin đăng không ghi)";

const ROOM: Room = {
  id: "r1",
  name: "Phòng An",
  addr: "12 Lê Lợi",
  district: "Quận 1",
  price: 3800000,
  area: 25,
  dims: "5x5",
  lat: 10,
  lng: 106,
  amen: ["Máy lạnh"],
  fees: { e: 3500, w: 100000, i: 0, p: null },
  dep: 2,
  pros: "Gần chợ",
  cons: "Hẻm nhỏ",
  host: "Cô Lan",
  phone: "0900000000",
  images: ["https://img.test/a.jpg", "https://img.test/b.jpg"],
};

const EVALUATION: Evaluation = { total: 86, label: "Rất phù hợp", met: 3, criteria: [] };

function dest(name: string, minutes = 12): DestinationCommute {
  return {
    destination: { n: name, a: "addr", lat: 1, lng: 2, priority: 1 },
    commute: {
      km: 3,
      moto: { min: minutes, km: 3, estimated: false },
      walk: { min: 40, estimated: false },
      bus: { min: 20, route: "01" },
      metro: null,
    },
  };
}

// The callbacks are the only external dependencies: no network, database or clock is used.
const onRemove = vi.fn<(id: string) => void>();
const onOpenMap = vi.fn<(id: string) => void>();

function show(over: Partial<Props> = {}, url = "/so-sanh") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <RoomColumn
        room={ROOM}
        tags={[]}
        commutes={[]}
        amenities={[]}
        mode="all"
        evaluation={null}
        recommended={false}
        onRemove={onRemove}
        onOpenMap={onOpenMap}
        {...over}
      />
    </MemoryRouter>,
  );
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const amenityTexts = () =>
  screen.queryAllByRole("listitem").map((item: HTMLElement) => item.textContent);
/** The text of one fee line: its label followed by its value. */
const feeLine = (label: string) => screen.getByText(label).parentElement?.textContent;
const detailHrefs = () =>
  screen.getAllByRole("link").map((link: HTMLElement) => link.getAttribute("href"));

beforeEach(() => {
  onRemove.mockReset();
  onOpenMap.mockReset();
});

afterEach(cleanup);

describe("RoomColumn - normal", () => {
  it("shows the name, monthly price, size and district of the room", () => {
    show();
    expect(screen.getByRole("article", { name: "Phòng An" })).toBeTruthy();
    expect(screen.getByText("3.800.000đ")).toBeTruthy();
    expect(screen.getByText("/tháng")).toBeTruthy();
    expect(screen.getByText("25 m² · 5x5 · Quận 1")).toBeTruthy();
  });

  it("shows the first photo of the room", () => {
    show();
    expect(screen.getByRole("img").getAttribute("src")).toBe("https://img.test/a.jpg");
  });

  it("shows the pros and cons under their own labels", () => {
    show();
    expect(screen.getByText("Ưu điểm:").parentElement?.textContent).toBe("Ưu điểm: Gần chợ");
    expect(screen.getByText("Nhược điểm:").parentElement?.textContent).toBe("Nhược điểm: Hẻm nhỏ");
  });

  it("shows each known fee with its unit and the deposit in months", () => {
    show({ room: { ...ROOM, fees: { e: 3500, w: 100000, i: 80000, p: 120000 } } });
    expect(feeLine("Điện")).toBe("Điện3.500đ/kWh");
    expect(feeLine("Nước")).toBe("Nước100.000đ/người");
    expect(feeLine("Internet")).toBe("Internet80.000đ");
    expect(feeLine("Giữ xe")).toBe("Giữ xe120.000đ");
    expect(feeLine("Tiền cọc")).toBe("Tiền cọc2 tháng");
  });

  it("shows the score and its label when the room was evaluated", () => {
    show({ evaluation: EVALUATION });
    expect(screen.getByText("86/100")).toBeTruthy();
    expect(screen.getByText("Rất phù hợp")).toBeTruthy();
    expect(screen.queryByText("Khuyên chọn")).toBeNull();
  });

  it("marks the recommended room", () => {
    show({ evaluation: EVALUATION, recommended: true });
    expect(screen.getByText("Khuyên chọn")).toBeTruthy();
  });

  it("shows every tag", () => {
    show({ tags: ["Rẻ nhất", "Gần nhất"] });
    expect(screen.getByText("Rẻ nhất")).toBeTruthy();
    expect(screen.getByText("Gần nhất")).toBeTruthy();
  });

  it("tells listed amenities apart from those the listing does not mention", () => {
    show({ amenities: ["Máy lạnh", "Ban công"] });
    const [listed, missing] = amenityTexts();
    expect(listed).toContain("Máy lạnh");
    expect(listed).not.toContain(NOT_LISTED);
    expect(missing).toContain("Ban công");
    expect(missing).toContain(NOT_LISTED);
  });

  it("shows the travel times to a destination, including walking", () => {
    show({ commutes: [dest("Trường A")] });
    expect(screen.getByText("Đến Trường A")).toBeTruthy();
    expect(screen.getByText("12 phút")).toBeTruthy();
    expect(screen.getByText("20 phút")).toBeTruthy();
    expect(screen.getByText("Đi bộ")).toBeTruthy();
    expect(screen.getByText("40 phút")).toBeTruthy();
  });

  it.each<[ViewMode, string[]]>([
    ["all", []],
    ["commute", ["commute"]],
    ["amen", ["amen"]],
  ])("highlights the right section in %s mode", (mode: ViewMode, expected: string[]) => {
    const { container } = show({ mode });
    const highlighted = [...container.querySelectorAll<HTMLElement>("[data-sec]")]
      .filter((section: HTMLElement) => section.classList.contains(styles.highlight ?? ""))
      .map((section: HTMLElement) => section.dataset.sec);
    expect(highlighted).toEqual(expected);
  });

  it("links to the room and keeps the search, sentence and filters", () => {
    show({ searchId: "s1" }, "/so-sanh?searchId=s1&q=gan+truong&filters=wifi&other=x");
    const expected = "/phong/r1?searchId=s1&q=gan+truong&filters=wifi";
    expect(detailHrefs()).toEqual([expected, expected]);
    // dom-accessibility-api trims inline children, so the space is only checked in the text.
    const details = screen.getByRole("link", { name: /^Chi tiết phòng\s*Phòng An$/ });
    expect(details.textContent).toBe("Chi tiết phòng Phòng An");
  });

  it("asks to remove only this room", () => {
    show();
    fireEvent.click(button("Bỏ Phòng An khỏi so sánh"));
    expect(onRemove.mock.calls).toEqual([["r1"]]);
    expect(onOpenMap).not.toHaveBeenCalled();
  });

  it("asks to open the map on this room", () => {
    show();
    fireEvent.click(button(/Xem bản đồ/));
    expect(onOpenMap.mock.calls).toEqual([["r1"]]);
    expect(onRemove).not.toHaveBeenCalled();
  });
});

describe("RoomColumn - boundary", () => {
  it("says no destination is set when there are no commutes", () => {
    show({ commutes: [] });
    expect(screen.getByText(NO_DESTINATION)).toBeTruthy();
    expect(screen.queryByText("Xe máy")).toBeNull();
  });

  it.each([1, 2, 3])("shows one block for each of %i destinations", (count: number) => {
    const names = ["Trường A", "Trường B", "Trường C"].slice(0, count);
    show({ commutes: names.map((name: string) => dest(name)) });
    const shown = screen.getAllByText(/^Đến /).map((title: HTMLElement) => title.textContent);
    expect(shown).toEqual(names.map((name: string) => `Đến ${name}`));
    expect(screen.getAllByText("Xe máy")).toHaveLength(count);
    expect(screen.queryByText(NO_DESTINATION)).toBeNull();
  });

  it.each<[number, string]>([
    [0, "Miễn phí"],
    [1, "1đ/kWh"],
    [999, "999đ/kWh"],
    [1000, "1.000đ/kWh"],
  ])("shows an electricity fee of %i as %s", (fee: number, expected: string) => {
    show({ room: { ...ROOM, fees: { ...ROOM.fees, e: fee } } });
    expect(feeLine("Điện")).toBe(`Điện${expected}`);
  });

  it.each<[number, string]>([
    [0, "0 tháng"],
    [0.5, "0,5 tháng"],
    [1, "1 tháng"],
  ])("shows a deposit of %d months as %s", (dep: number, expected: string) => {
    show({ room: { ...ROOM, dep } });
    expect(feeLine("Tiền cọc")).toBe(`Tiền cọc${expected}`);
  });

  it.each([0, 1, 99, 100])("shows a score of %i out of 100", (total: number) => {
    show({ evaluation: { ...EVALUATION, total } });
    expect(screen.getByText(`${total}/100`)).toBeTruthy();
  });

  it("shows a price and an area of zero", () => {
    show({ room: { ...ROOM, price: 0, area: 0 } });
    expect(screen.getByText("0đ")).toBeTruthy();
    expect(screen.getByText("0 m² · 5x5 · Quận 1")).toBeTruthy();
  });

  it("lists no amenity when none of the compared rooms has one", () => {
    show({ room: { ...ROOM, amen: [] }, amenities: [] });
    expect(amenityTexts()).toEqual([]);
  });

  it("marks every amenity as not listed when the room has none", () => {
    show({ room: { ...ROOM, amen: [] }, amenities: ["Máy lạnh", "Ban công"] });
    expect(screen.getAllByText(NOT_LISTED)).toHaveLength(2);
  });

  it("links to the room without a query when there is no search", () => {
    show({}, "/so-sanh?q=gan+truong");
    expect(detailHrefs()).toEqual(["/phong/r1", "/phong/r1"]);
  });
});

describe("RoomColumn - errors", () => {
  it("shows unknown fees as unknown, not as free", () => {
    show({ room: { ...ROOM, fees: { e: null, w: null, i: null, p: null } } });
    expect(screen.getAllByText("Chưa rõ")).toHaveLength(4);
    expect(screen.queryByText("Miễn phí")).toBeNull();
  });

  it("shows no score or recommendation when the evaluation is missing", () => {
    show({ evaluation: null, recommended: true });
    expect(screen.queryByText(/\/100$/)).toBeNull();
    expect(screen.queryByText("Khuyên chọn")).toBeNull();
  });

  it("shows the photo placeholder when the room has no photo", () => {
    show({ room: { ...ROOM, images: [] } });
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("Ảnh minh họa")).toBeTruthy();
  });

  it("falls back to the placeholder when the photo fails to load", () => {
    show();
    fireEvent.error(screen.getByRole("img", { name: "Ảnh phòng 1" }));
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("Ảnh phòng 1")).toBeTruthy();
    fireEvent.click(button("Ảnh tiếp theo"));
    expect(screen.getByRole("img", { name: "Ảnh phòng 2" }).getAttribute("src")).toBe(
      ROOM.images[1],
    );
  });

  // Homie does not contact the host. The phone number is only on the room details page.
  it.each(["0900000000", ""])(
    "offers no way to contact the host when the phone is '%s'",
    (phone: string) => {
      show({ room: { ...ROOM, phone } });
      const names = screen.getAllByRole("button").map((item: HTMLElement) => item.textContent);
      expect(names.some((name: string | null) => /liên hệ|0900000000/i.test(name ?? ""))).toBe(
        false,
      );
      expect(screen.queryByText(/chủ phòng|0900000000/)).toBeNull();
      expect(screen.getByRole("link", { name: /Chi tiết phòng/ })).toBeTruthy();
    },
  );

  it("shows markup in listing text as plain text", () => {
    show({ room: { ...ROOM, images: [], name: "<img src=x> Phòng", pros: "<b>Rẻ</b>" } });
    const card = screen.getByRole("article", { name: "<img src=x> Phòng" });
    expect(within(card).getByText("<b>Rẻ</b>")).toBeTruthy();
    expect(card.querySelector("img")).toBeNull();
  });
});
