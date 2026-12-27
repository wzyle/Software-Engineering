// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CriterionScore, Evaluation, Preferences } from "@/types/preferences";
import type { Room } from "@/types/room";
import type { AnalysisStatus } from "@/types/search";
import { AnalysisPanel, type TopRoom } from "./AnalysisPanel";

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
  pros: "",
  cons: "",
  host: "A",
  phone: "0900000000",
  images: [],
};

const PREFS: Preferences = {
  budget: 3000000,
  importance: { budget: "Vừa", commute: "Vừa", quiet: "Vừa", traffic: "Vừa" },
};

function crit(key: CriterionScore["key"], score: number, reason: string): CriterionScore {
  return { key, label: key, icon: "x", score, raw: score, importance: "Vừa", reason };
}

function evaluation(patch: Partial<Evaluation> = {}): Evaluation {
  return {
    total: 80,
    label: "Phù hợp",
    met: 2,
    criteria: [
      crit("budget", 5, "giá ổn"),
      crit("commute", 9, "gần điểm đến"),
      crit("quiet", 8, "yên tĩnh"),
    ],
    ...patch,
  };
}

function top(n: number): TopRoom[] {
  return Array.from({ length: n }, (_: unknown, i: number): TopRoom => ({
    room: { ...ROOM, id: `r${i + 1}`, name: `Phòng ${i + 1}` },
    evaluation: evaluation({ total: 90 - i }),
  }));
}

interface Props {
  status?: AnalysisStatus;
  searchId?: string;
  prefs?: Preferences;
  destinationName?: string | null;
  hasApplied?: boolean;
  fresh?: boolean;
  top?: readonly TopRoom[];
  nearCount?: number;
  url?: string;
}

function show(p: Props = {}) {
  const onAnalyze = vi.fn<() => void>();
  const onEditCriteria = vi.fn<() => void>();
  const onCompareTop = vi.fn<() => void>();
  render(
    <MemoryRouter initialEntries={[p.url ?? "/tim-phong"]}>
      <AnalysisPanel
        status={p.status ?? "done"}
        searchId={p.searchId}
        prefs={p.prefs ?? PREFS}
        destinationName={p.destinationName === undefined ? "Bách Khoa" : p.destinationName}
        hasApplied={p.hasApplied ?? true}
        fresh={p.fresh ?? true}
        top={p.top ?? top(2)}
        nearCount={p.nearCount ?? 0}
        onAnalyze={onAnalyze}
        onEditCriteria={onEditCriteria}
        onCompareTop={onCompareTop}
      />
    </MemoryRouter>,
  );
  return { onAnalyze, onEditCriteria, onCompareTop };
}

afterEach(cleanup);

describe("AnalysisPanel - normal", () => {
  it("shows a loading message while the analysis is running", () => {
    show({ status: "loading" });
    expect(screen.getByRole("status").textContent).toMatch(/Đang phân tích/);
    expect(screen.queryByText("Kết quả phân tích")).toBeNull();
  });

  it("asks the user to set criteria when no analysis was ever run", () => {
    const { onEditCriteria } = show({ hasApplied: false });
    expect(screen.getByText(/Đặt tiêu chí ưu tiên và bấm Phân tích/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Đặt tiêu chí ưu tiên/ }));
    expect(onEditCriteria).toHaveBeenCalledTimes(1);
  });

  it("tells the user the criteria changed and lets them re-run when the result is stale", () => {
    const { onAnalyze } = show({ fresh: false });
    expect(screen.getByText(/Tiêu chí đã đổi/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Phân tích/ }));
    expect(onAnalyze).toHaveBeenCalledTimes(1);
  });

  it("shows the result heading, ranked rooms and the disclaimer when fresh", () => {
    show();
    expect(screen.getByRole("heading", { name: /Kết quả phân tích/ })).toBeTruthy();
    // The name appears twice: visible title and the link's sr-only text.
    expect(screen.getAllByText("Phòng 1")).toHaveLength(2);
    expect(screen.getAllByText("Phòng 2")).toHaveLength(2);
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText(/chỉ để tham khảo/)).toBeTruthy();
  });

  it("shows each room's score and match label", () => {
    show({ top: top(1) });
    expect(screen.getByLabelText("Điểm phù hợp 90 trên 100")).toBeTruthy();
    expect(screen.getByText("Phù hợp")).toBeTruthy();
  });

  it("explains each room with its two best-scoring criteria, best first", () => {
    show({ top: top(1) });
    expect(screen.getByText("gần điểm đến; yên tĩnh")).toBeTruthy();
  });

  it("summarises the priorities: budget with thousands dots and the destination", () => {
    show();
    expect(
      screen.getByText("Ưu tiên: ngân sách tối đa 3.000.000đ, điểm đến Bách Khoa."),
    ).toBeTruthy();
  });

  it("mentions only criteria whose importance is not the default Vừa", () => {
    show({
      prefs: { ...PREFS, importance: { ...PREFS.importance, commute: "Cao", quiet: "Thấp" } },
    });
    const text = screen.getByText(/^Ưu tiên:/).textContent ?? "";
    expect(text).toContain("di chuyển mức cao");
    expect(text).toContain("yên tĩnh mức thấp");
    expect(text).not.toContain("ngân sách mức");
  });

  it("links each room to its detail page with the search id and current query", () => {
    show({ searchId: "s9", url: "/tim-phong?q=abc", top: top(1) });
    expect(screen.getByRole("link", { name: /Xem chi tiết/ }).getAttribute("href")).toBe(
      "/phong/r1?searchId=s9&q=abc",
    );
  });

  it("shows the near-match notice with the count", () => {
    show({ nearCount: 3 });
    expect(screen.getByText(/Có 3 phòng vượt ngân sách một chút/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Xem gợi ý gần đúng" })).toBeTruthy();
  });

  it("calls the compare and edit handlers from the action buttons", () => {
    const { onCompareTop, onEditCriteria } = show();
    fireEvent.click(screen.getByRole("button", { name: /So sánh 2 phòng này/ }));
    fireEvent.click(screen.getByRole("button", { name: /Chỉnh tiêu chí/ }));
    expect(onCompareTop).toHaveBeenCalledTimes(1);
    expect(onEditCriteria).toHaveBeenCalledTimes(1);
  });

  it("scrolls smoothly to the near group, 80px above it, when the near link is clicked", () => {
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    const target = document.createElement("div");
    target.id = "near-group";
    document.body.appendChild(target);
    show({ nearCount: 1 });
    fireEvent.click(screen.getByRole("link", { name: "Xem gợi ý gần đúng" }));
    expect(scroll).toHaveBeenCalledTimes(1);
    const arg = scroll.mock.calls[0]?.[0] as ScrollToOptions;
    expect(arg.behavior).toBe("smooth");
    expect(arg.top).toBe(-80);
    target.remove();
    scroll.mockRestore();
  });
});

describe("AnalysisPanel - boundary", () => {
  it("shows the empty-result message and no list when there are 0 rooms", () => {
    show({ top: [] });
    expect(screen.getByText("Không có phòng nào khớp bộ lọc hiện tại.")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("disables the compare button with 0 rooms", () => {
    show({ top: [] });
    expect(
      (screen.getByRole("button", { name: /So sánh 0 phòng này/ }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("disables the compare button with 1 room (min-1 for comparing)", () => {
    show({ top: top(1) });
    expect(
      (screen.getByRole("button", { name: /So sánh 1 phòng này/ }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("enables the compare button with exactly 2 rooms (min)", () => {
    show({ top: top(2) });
    expect(
      (screen.getByRole("button", { name: /So sánh 2 phòng này/ }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("lists 3 rooms in order when there are more than 2", () => {
    show({ top: top(3) });
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("hides the near-match notice when nearCount is 0", () => {
    show({ nearCount: 0 });
    expect(screen.queryByText(/vượt ngân sách một chút/)).toBeNull();
  });

  it("shows the near-match notice when nearCount is 1", () => {
    show({ nearCount: 1 });
    expect(screen.getByText(/Có 1 phòng vượt ngân sách một chút/)).toBeTruthy();
  });

  it("treats a budget of 1 as set and shows the result", () => {
    show({ prefs: { ...PREFS, budget: 1 } });
    expect(screen.getByText(/ngân sách tối đa 1đ/)).toBeTruthy();
  });

  it("treats a budget of 0 as not set and shows the prompt", () => {
    show({ prefs: { ...PREFS, budget: 0 } });
    expect(screen.getByText(/Đặt tiêu chí ưu tiên và bấm Phân tích/)).toBeTruthy();
  });

  it("shows a budget just below the thousands separator without a dot", () => {
    show({ prefs: { ...PREFS, budget: 999 } });
    expect(screen.getByText(/ngân sách tối đa 999đ/)).toBeTruthy();
  });

  it("puts a dot at a budget of exactly 1000", () => {
    show({ prefs: { ...PREFS, budget: 1000 } });
    expect(screen.getByText(/ngân sách tối đa 1\.000đ/)).toBeTruthy();
  });

  it("omits the priority clauses for criteria when every importance is Vừa", () => {
    show();
    expect(screen.getByText(/^Ưu tiên:/).textContent).not.toMatch(/mức/);
  });

  it("shows a room that has only one criterion without crashing", () => {
    show({
      top: [{ room: ROOM, evaluation: evaluation({ criteria: [crit("budget", 5, "giá ổn")] }) }],
    });
    expect(screen.getByText(/giá ổn/)).toBeTruthy();
  });

  it("shows a score of 0 and a score of 100 as given", () => {
    show({
      top: [
        { room: ROOM, evaluation: evaluation({ total: 0 }) },
        { room: { ...ROOM, id: "r2" }, evaluation: evaluation({ total: 100 }) },
      ],
    });
    expect(screen.getByLabelText("Điểm phù hợp 0 trên 100")).toBeTruthy();
    expect(screen.getByLabelText("Điểm phù hợp 100 trên 100")).toBeTruthy();
  });
});

describe("AnalysisPanel - errors", () => {
  it("shows the prompt instead of results when there is no destination", () => {
    show({ destinationName: null });
    expect(screen.getByText(/Đặt tiêu chí ưu tiên và bấm Phân tích/)).toBeTruthy();
    expect(screen.queryByText("Kết quả phân tích")).toBeNull();
  });

  it("shows the prompt instead of results when the budget is missing", () => {
    show({ prefs: { ...PREFS, budget: null } });
    expect(screen.getByText(/Đặt tiêu chí ưu tiên và bấm Phân tích/)).toBeTruthy();
  });

  it("shows the loading message even when the other inputs are invalid", () => {
    show({ status: "loading", destinationName: null, hasApplied: false });
    expect(screen.getByRole("status").textContent).toMatch(/Đang phân tích/);
  });

  it("shows the prompt, not the stale notice, when nothing was ever applied and the result is not fresh", () => {
    show({ hasApplied: false, fresh: false });
    expect(screen.getByText(/Đặt tiêu chí ưu tiên và bấm Phân tích/)).toBeTruthy();
    expect(screen.queryByText(/Tiêu chí đã đổi/)).toBeNull();
  });

  it("does not crash for a room whose evaluation has no criteria", () => {
    show({ top: [{ room: ROOM, evaluation: evaluation({ criteria: [] }) }] });
    expect(screen.getAllByText("Phòng Test").length).toBeGreaterThan(0);
  });

  it("does not scroll when the near-group element is missing from the page", () => {
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    show({ nearCount: 2 });
    fireEvent.click(screen.getByRole("link", { name: "Xem gợi ý gần đúng" }));
    expect(scroll).not.toHaveBeenCalled();
    scroll.mockRestore();
  });

  it("does not call any handler just by rendering", () => {
    const { onAnalyze, onEditCriteria, onCompareTop } = show();
    expect(onAnalyze).not.toHaveBeenCalled();
    expect(onEditCriteria).not.toHaveBeenCalled();
    expect(onCompareTop).not.toHaveBeenCalled();
  });

  it("shows a room name with markup characters only as text", () => {
    show({ top: [{ room: { ...ROOM, name: "<b>X</b>" }, evaluation: evaluation() }] });
    expect(screen.getAllByText("<b>X</b>").length).toBeGreaterThan(0);
    expect(document.querySelector("b")).toBeNull();
  });
});
