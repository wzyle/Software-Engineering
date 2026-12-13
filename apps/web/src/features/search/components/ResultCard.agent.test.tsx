// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DestinationCommute } from "@/services/searchApi";
import type { Commute, Room } from "@/types/room";
import { ResultCard } from "./ResultCard";

const ROOM: Room = {
  id: "r1",
  name: "Phòng Test",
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
  pros: "Gần chợ",
  cons: "",
  host: "A",
  phone: "0900000000",
  images: ["https://img.test/a.jpg"],
};

function makeCommute(patch: Partial<Commute> = {}): Commute {
  return {
    km: 3,
    moto: { min: 12, km: 3, estimated: false },
    walk: { min: 40, estimated: false },
    bus: { min: 20, route: "01" },
    metro: null,
    ...patch,
  };
}

function dest(name: string, commute: Commute = makeCommute()): DestinationCommute {
  return { destination: { n: name, a: "addr", lat: 1, lng: 2, priority: 1 }, commute };
}

interface Props {
  room?: Room;
  commutes?: readonly DestinationCommute[];
  score?: number;
  searchId?: string;
  near?: { over: number; closer: number };
  compared?: boolean;
  url?: string;
}

function show(p: Props = {}) {
  const onToggleCompare = vi.fn<() => void>();
  const onAskLogin = vi.fn<() => void>();
  render(
    <MemoryRouter initialEntries={[p.url ?? "/tim-phong"]}>
      <ResultCard
        room={p.room ?? ROOM}
        commutes={p.commutes ?? []}
        score={p.score}
        searchId={p.searchId}
        near={p.near}
        compared={p.compared ?? false}
        onToggleCompare={onToggleCompare}
        onAskLogin={onAskLogin}
      />
    </MemoryRouter>,
  );
  return { onToggleCompare, onAskLogin };
}

afterEach(cleanup);

describe("ResultCard - normal", () => {
  it("shows the price with thousands dots, the per-month label, area and district", () => {
    show();
    expect(screen.getByText("3.800.000đ")).toBeTruthy();
    expect(screen.getByText("/tháng")).toBeTruthy();
    expect(screen.getByText(/25 m²/)).toBeTruthy();
    expect(screen.getByText(/Quận 1/)).toBeTruthy();
    expect(screen.getByText("12 Lê Lợi")).toBeTruthy();
  });

  it("shows the room photo from the first image", () => {
    show();
    expect(screen.getByRole("img").getAttribute("src")).toBe("https://img.test/a.jpg");
  });

  it("shows the match score badge when a score is given", () => {
    show({ score: 87 });
    expect(screen.getByLabelText("Điểm phù hợp 87 trên 100")).toBeTruthy();
  });

  it("shows the over-budget and closer tags for a near match", () => {
    show({ near: { over: 500000, closer: 7 } });
    expect(screen.getByText("Vượt ngân sách 500.000 đ/tháng")).toBeTruthy();
    expect(screen.getByText("Gần hơn 7 phút so với trung bình")).toBeTruthy();
  });

  it("shows motorbike minutes to each destination", () => {
    show({
      commutes: [
        dest("Bách Khoa"),
        dest("Chợ Bến Thành", makeCommute({ moto: { min: 25, km: 6, estimated: false } })),
      ],
    });
    expect(screen.getByText(/12 phút xe máy đến Bách Khoa/)).toBeTruthy();
    expect(screen.getByText(/25 phút xe máy đến Chợ Bến Thành/)).toBeTruthy();
  });

  it("marks an estimated motorbike time and adds the metro time when available", () => {
    show({
      commutes: [
        dest(
          "Bách Khoa",
          makeCommute({
            moto: { min: 15, km: 4, estimated: true },
            metro: { min: 30, station: "S" },
          }),
        ),
      ],
    });
    expect(
      screen.getByText(/15 phút xe máy đến Bách Khoa \(ước tính\) · Metro 30 phút/),
    ).toBeTruthy();
  });

  it("shows the room's pros text", () => {
    show();
    expect(screen.getByText("Gần chợ")).toBeTruthy();
  });

  it("links to the room detail page keeping the search id and the current query", () => {
    show({ searchId: "s9", url: "/tim-phong?q=abc" });
    const link = screen.getByRole("link", { name: /Xem chi tiết/ });
    expect(link.getAttribute("href")).toBe("/phong/r1?searchId=s9&q=abc");
  });

  it("links to the plain detail page when there is no search id", () => {
    show();
    expect(screen.getByRole("link", { name: /Xem chi tiết/ }).getAttribute("href")).toBe(
      "/phong/r1",
    );
  });

  it("calls onToggleCompare when the compare checkbox is clicked", () => {
    const { onToggleCompare } = show();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onToggleCompare).toHaveBeenCalledTimes(1);
  });

  it("reflects the compared flag in the checkbox", () => {
    show({ compared: true });
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(true);
  });

  it("asks the user to log in when the save button is clicked", () => {
    const { onAskLogin } = show();
    fireEvent.click(screen.getByRole("button", { name: "Lưu phòng" }));
    expect(onAskLogin).toHaveBeenCalledTimes(1);
  });
});

describe("ResultCard - boundary", () => {
  it("shows no score badge when score is undefined", () => {
    show();
    expect(screen.queryByLabelText(/Điểm phù hợp/)).toBeNull();
  });

  it("shows a score badge for a score of 0 (zero is a real score)", () => {
    show({ score: 0 });
    expect(screen.getByLabelText("Điểm phù hợp 0 trên 100")).toBeTruthy();
  });

  it("shows the badge at the maximum score 100", () => {
    show({ score: 100 });
    expect(screen.getByLabelText("Điểm phù hợp 100 trên 100")).toBeTruthy();
  });

  it("shows the no-destination message when the commute list is empty", () => {
    show({ commutes: [] });
    expect(screen.getByText(/Chưa đặt điểm đến/)).toBeTruthy();
  });

  it("hides the no-destination message with exactly one commute", () => {
    show({ commutes: [dest("Bách Khoa")] });
    expect(screen.queryByText(/Chưa đặt điểm đến/)).toBeNull();
    expect(screen.getAllByText(/phút xe máy đến/)).toHaveLength(1);
  });

  it("shows zero motorbike minutes as 0", () => {
    show({ commutes: [dest("Gần", makeCommute({ moto: { min: 0, km: 0, estimated: false } }))] });
    expect(screen.getByText(/0 phút xe máy đến Gần/)).toBeTruthy();
  });

  it("shows no near-match tags when near is undefined", () => {
    show();
    expect(screen.queryByText(/Vượt ngân sách/)).toBeNull();
    expect(screen.queryByText(/Gần hơn/)).toBeNull();
  });

  it("shows near-match tags with zero values", () => {
    show({ near: { over: 0, closer: 0 } });
    expect(screen.getByText("Vượt ngân sách 0 đ/tháng")).toBeTruthy();
    expect(screen.getByText("Gần hơn 0 phút so với trung bình")).toBeTruthy();
  });

  it("hides the pros row when pros is an empty string", () => {
    show({ room: { ...ROOM, pros: "" } });
    expect(screen.queryByText("Gần chợ")).toBeNull();
  });

  it("shows a price of 0 as 0đ", () => {
    show({ room: { ...ROOM, price: 0 } });
    expect(screen.getByText("0đ")).toBeTruthy();
  });

  it("shows the smallest price below the thousands separator without a dot", () => {
    show({ room: { ...ROOM, price: 999 } });
    expect(screen.getByText("999đ")).toBeTruthy();
  });

  it("puts a dot at exactly 1000", () => {
    show({ room: { ...ROOM, price: 1000 } });
    expect(screen.getByText("1.000đ")).toBeTruthy();
  });

  it("falls back to the photo placeholder when the room has no images", () => {
    show({ room: { ...ROOM, images: [] } });
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("Ảnh minh họa")).toBeTruthy();
  });

  it("omits the search id from the link when it is an empty string", () => {
    show({ searchId: "" });
    expect(screen.getByRole("link", { name: /Xem chi tiết/ }).getAttribute("href")).toBe(
      "/phong/r1",
    );
  });
});

describe("ResultCard - errors", () => {
  it("falls back to the placeholder when the photo fails to load", () => {
    show();
    fireEvent.error(screen.getByRole("img"));
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("Ảnh minh họa")).toBeTruthy();
  });

  it("does not call any handler just by rendering", () => {
    const { onAskLogin, onToggleCompare } = show();
    expect(onAskLogin).not.toHaveBeenCalled();
    expect(onToggleCompare).not.toHaveBeenCalled();
  });

  it("lets an error thrown by onAskLogin surface instead of swallowing it", () => {
    const onAskLogin = vi.fn<() => void>(() => {
      throw new Error("login failed");
    });
    render(
      <MemoryRouter>
        <ResultCard
          room={ROOM}
          commutes={[]}
          compared={false}
          onToggleCompare={vi.fn<() => void>()}
          onAskLogin={onAskLogin}
        />
      </MemoryRouter>,
    );
    // React reports handler errors to window; silence the jsdom noise.
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onError = (e: ErrorEvent): void => e.preventDefault();
    window.addEventListener("error", onError);
    fireEvent.click(screen.getByRole("button", { name: "Lưu phòng" }));
    window.removeEventListener("error", onError);
    spy.mockRestore();
    expect(onAskLogin).toHaveBeenCalledTimes(1);
  });

  it("does not crash on a room name with markup characters and shows it only as text", () => {
    show({ room: { ...ROOM, name: "<b>X</b>" } });
    expect(screen.getByRole("link", { name: /<b>X<\/b>/ })).toBeTruthy();
    expect(document.querySelector("b")).toBeNull();
  });

  it("keeps rendering when a destination name is an empty string", () => {
    show({ commutes: [dest("")] });
    expect(screen.getByText(/phút xe máy đến/)).toBeTruthy();
  });
});
