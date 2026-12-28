// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DestinationCommute } from "@/services/searchApi";
import type { HostInfo, Room, RoomDetails } from "@/types/room";
import { SummaryAside } from "./SummaryAside";

type Props = ComponentProps<typeof SummaryAside>;

const ROOM: Room = {
  id: "r1",
  name: "Phòng trọ gần trường",
  addr: "12 Võ Văn Ngân",
  district: "Thủ Đức",
  price: 3800000,
  area: 25,
  dims: "5 x 5 m",
  lat: 10.85,
  lng: 106.77,
  amen: [],
  fees: { e: 3500, w: 100000, i: 0, p: 0 },
  dep: 1,
  pros: "",
  cons: "",
  host: "Cô Lan",
  phone: "0900000123",
  images: [],
};

const HOST: HostInfo = {
  name: "Cô Lan",
  initial: "L",
  phone: "0900 000 123",
  masked: "0900 *** ***",
  zalo: "lan-zalo",
};

const DETAILS: RoomDetails = {
  typeLabel: "Phòng trọ",
  updatedDate: "20/12/2026",
  updatedTime: "08:30",
  address: "12 Võ Văn Ngân, Thủ Đức",
  facts: [],
  amenities: [],
  rules: [],
  fees: [],
  deposit: "1 tháng",
  host: HOST,
  source: { name: "Trang tin A", url: "https://example.com/tin/1" },
};

const trip = (name: string, min = 11, estimated = false): DestinationCommute => ({
  destination: { n: name, a: `Địa chỉ ${name}`, lat: 10.8, lng: 106.7, priority: 1 },
  commute: {
    km: 3.3,
    moto: { min, km: 4.5, estimated },
    walk: { min: 56, estimated: false },
    bus: { min: 26, route: "93" },
    metro: null,
  },
});

const onSave = vi.fn<() => void>();
const onToggleCompare = vi.fn<() => void>();
const onOpenMap = vi.fn<() => void>();
const onRevealPhone = vi.fn<() => void>();
const callbacks = { onSave, onToggleCompare, onOpenMap, onRevealPhone };

const show = (over: Partial<Props> = {}) =>
  render(
    <SummaryAside
      room={ROOM}
      details={DETAILS}
      commutes={[]}
      score={undefined}
      compared={false}
      phoneVisible={false}
      saved={false}
      {...callbacks}
      {...over}
    />,
  );

const showHost = (host: Partial<HostInfo>, over: Partial<Props> = {}) =>
  show({ details: { ...DETAILS, host: { ...HOST, ...host } }, ...over });

const button = (name: string) => screen.getByRole("button", { name });
const commuteLines = () =>
  screen.queryAllByText(/phút đến/).map((line: HTMLElement) => line.textContent);

const consoleError = vi.spyOn(console, "error");

beforeEach(() => {
  consoleError.mockReset();
  Object.values(callbacks).forEach((callback: typeof onSave) => callback.mockReset());
});

afterEach(cleanup);

describe("SummaryAside - normal", () => {
  it("shows the monthly price, area and district in a labelled sidebar", () => {
    show();
    expect(screen.getByRole("complementary", { name: "Tóm tắt phòng" })).toBeTruthy();
    expect(screen.getByText("3.800.000đ")).toBeTruthy();
    expect(screen.getByText("/tháng")).toBeTruthy();
    expect(screen.getByText("25 m² · Thủ Đức")).toBeTruthy();
  });

  it("shows the match score out of 100 when there is one", () => {
    show({ score: 76 });
    expect(screen.getByLabelText("Điểm phù hợp 76 trên 100").textContent).toBe("76/100");
  });

  it("shows a routed motorbike time without an estimate note", () => {
    show({ commutes: [trip("Trường A")] });
    expect(screen.getByText("11 phút đến Trường A")).toBeTruthy();
    expect(screen.queryByText(/ước tính/)).toBeNull();
  });

  it("marks only the motorbike times that are estimated", () => {
    show({ commutes: [trip("Trường A", 11, true), trip("Trường B", 20)] });
    expect(screen.getByText("11 phút đến Trường A (ước tính)")).toBeTruthy();
    expect(screen.getByText("20 phút đến Trường B")).toBeTruthy();
  });

  it("offers to save and compare a room that is neither saved nor compared", () => {
    show();
    expect(button("Lưu").getAttribute("aria-pressed")).toBe("false");
    expect(button("Thêm vào so sánh")).toBeTruthy();
  });

  it("shows that a room is saved without marking it as compared", () => {
    show({ saved: true });
    expect(button("Đã lưu").getAttribute("aria-pressed")).toBe("true");
    expect(button("Thêm vào so sánh")).toBeTruthy();
  });

  it("shows that a room is compared without marking it as saved", () => {
    show({ compared: true });
    expect(button("Đã thêm vào so sánh")).toBeTruthy();
    expect(button("Lưu").getAttribute("aria-pressed")).toBe("false");
  });

  it.each<[string, keyof typeof callbacks]>([
    ["Lưu", "onSave"],
    ["Thêm vào so sánh", "onToggleCompare"],
    ["Xem bản đồ", "onOpenMap"],
    ["Hiện số 0900 *** ***", "onRevealPhone"],
  ])("clicking %s calls only %s, once", (name: string, expected: keyof typeof callbacks) => {
    show();
    fireEvent.click(button(name));
    Object.entries(callbacks).forEach(([key, callback]: [string, typeof onSave]) => {
      expect(callback).toHaveBeenCalledTimes(key === expected ? 1 : 0);
    });
  });

  it("shows the host and hides the full phone number until it is revealed", () => {
    show();
    expect(screen.getByText("Cô Lan")).toBeTruthy();
    expect(screen.getByText("Zalo: lan-zalo")).toBeTruthy();
    expect(button("Hiện số 0900 *** ***")).toBeTruthy();
    expect(screen.queryByText(/0900 000 123/)).toBeNull();
  });

  it("shows the full phone number once it is revealed", () => {
    show({ phoneVisible: true });
    expect(button("0900 000 123")).toBeTruthy();
    expect(screen.queryByText(/Hiện số/)).toBeNull();
  });

  it("links to the original listing safely in a new tab and shows the update date", () => {
    show();
    const link = screen.getByRole("link", { name: /Nguồn tin đăng: Trang tin A/ });
    expect(link.getAttribute("href")).toBe("https://example.com/tin/1");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(screen.getByText("Cập nhật lần cuối: 20/12/2026")).toBeTruthy();
  });
});

describe("SummaryAside - boundary", () => {
  it.each([0, 1, 99, 100])("shows a score of %i, including zero", (score: number) => {
    show({ score });
    expect(screen.getByLabelText(`Điểm phù hợp ${score} trên 100`)).toBeTruthy();
  });

  it("shows no score badge when the score is undefined", () => {
    show({ score: undefined });
    expect(screen.queryByLabelText(/Điểm phù hợp/)).toBeNull();
  });

  it.each<[number, string]>([
    [0, "0đ"],
    [1, "1đ"],
    [999, "999đ"],
    [1000, "1.000đ"],
    [999999, "999.999đ"],
    [1000000, "1.000.000đ"],
  ])("formats a price of %i as %s", (price: number, expected: string) => {
    show({ room: { ...ROOM, price } });
    expect(screen.getByText(expected)).toBeTruthy();
  });

  // A trip has at most 3 destinations.
  it.each([0, 1, 2, 3])("shows one line in order for each of %i destinations", (count: number) => {
    const names = ["Trường A", "Trường B", "Trường C"].slice(0, count);
    show({ commutes: names.map((name: string) => trip(name)) });
    const lines = commuteLines();
    expect(lines).toHaveLength(count);
    names.forEach((name: string, index: number) => {
      expect(lines[index]).toContain(`11 phút đến ${name}`);
    });
  });

  // API contract: motorbike times are never below 3 minutes.
  it.each([3, 4])("shows a motorbike time of %i minutes", (min: number) => {
    show({ commutes: [trip("Trường A", min)] });
    expect(screen.getByText(`${min} phút đến Trường A`)).toBeTruthy();
  });
});

describe("SummaryAside - errors", () => {
  it("shows the source as plain text when the listing has no link", () => {
    show({ details: { ...DETAILS, source: { name: "Trang tin A", url: "" } } });
    expect(screen.getByText("Nguồn tin đăng: Trang tin A")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it.each([false, true])(
    "shows no phone button when the host has no phone (revealed: %s)",
    (phoneVisible: boolean) => {
      showHost({ phone: "", masked: "" }, { phoneVisible });
      expect(screen.getByText("Cô Lan")).toBeTruthy();
      expect(screen.queryByText(/Hiện số/)).toBeNull();
      // Only save, compare and map are left.
      expect(screen.getAllByRole("button")).toHaveLength(3);
    },
  );

  it("shows no Zalo line when the host has no Zalo", () => {
    showHost({ zalo: "" });
    expect(screen.queryByText(/Zalo/)).toBeNull();
    expect(button("Hiện số 0900 *** ***")).toBeTruthy();
  });

  it("shows markup in listing data as plain text", () => {
    const name = "<img src=x> Lan";
    const { container } = showHost({ name });
    expect(screen.getByText(name)).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });

  it("renders valid data without any React warning", () => {
    show({ score: 76, commutes: [trip("Trường A"), trip("Trường B")] });
    expect(consoleError).not.toHaveBeenCalled();
  });
});
