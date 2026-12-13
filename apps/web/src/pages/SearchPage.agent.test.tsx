// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { useSearchPage } from "@/features/search/hooks/useSearchPage";
import type { SearchFilters } from "@/types/search";
import { SearchPage } from "./SearchPage";

type Page = ReturnType<typeof useSearchPage>;
type Item = Page["list"][number];
type NearItem = Page["nearItems"][number];

const mocks = vi.hoisted(() => ({
  page: null as unknown as Page,
  navigate: vi.fn<(to: string) => void>(),
}));

// Network, router and every child component are replaced: only SearchPage's own wiring is tested.
vi.mock("react-router-dom", () => ({
  useNavigate: (): typeof mocks.navigate => mocks.navigate,
  useSearchParams: (): [URLSearchParams] => [new URLSearchParams()],
}));
vi.mock("@/app/routes", () => ({
  ROUTES: { compareSearch: (id?: string | null): string => `/so-sanh/${id ?? "none"}` },
}));
vi.mock("@/data/places", () => ({ SEARCH_PLACES: [] }));
vi.mock("@/features/search/hooks/useSearchPage", () => ({ useSearchPage: (): Page => mocks.page }));

vi.mock("@/components/destination/DestinationBar", () => ({
  DestinationBar: (p: { disabled: boolean }) => (
    <div data-testid="destbar" data-disabled={String(p.disabled)} />
  ),
}));
vi.mock("@/components/ui/Button", () => ({
  Button: (p: { onClick: () => void; children: ReactNode }) => (
    <button onClick={p.onClick}>{p.children}</button>
  ),
}));
vi.mock("@/components/ui/EmptyState", () => ({
  EmptyState: (p: { message: string; actionLabel: string; onAction: () => void }) => (
    <div data-testid="empty">
      <span>{p.message}</span>
      <button onClick={p.onAction}>{p.actionLabel}</button>
    </div>
  ),
}));
vi.mock("@/features/search/components/AnalysisPanel", () => ({
  AnalysisPanel: (p: {
    nearCount: number;
    onAnalyze: () => void;
    onEditCriteria: () => void;
    onCompareTop: () => void;
  }) => (
    <div data-testid="analysis" data-near={p.nearCount}>
      <button onClick={p.onAnalyze}>analyze-panel</button>
      <button onClick={p.onEditCriteria}>edit-criteria</button>
      <button onClick={p.onCompareTop}>compare-top</button>
    </div>
  ),
}));
vi.mock("@/features/search/components/CompareBar", () => ({
  CompareBar: (p: {
    rooms: { id: string }[];
    onRemove: (id: string) => void;
    onClear: () => void;
    onView: () => void;
  }) => (
    <div data-testid="comparebar" data-rooms={p.rooms.map((r: { id: string }) => r.id).join(",")}>
      <button onClick={() => p.onRemove("x")}>bar-remove</button>
      <button onClick={p.onClear}>bar-clear</button>
      <button onClick={p.onView}>bar-view</button>
    </div>
  ),
}));
vi.mock("@/features/search/components/FilterSheet", () => ({
  FilterSheet: (p: {
    resultCount: number;
    hasDestination: boolean;
    onAnalyze: () => void;
    onClose: () => void;
  }) => (
    <div data-testid="sheet" data-count={p.resultCount} data-dest={String(p.hasDestination)}>
      <button onClick={p.onAnalyze}>sheet-analyze</button>
      <button onClick={p.onClose}>sheet-close</button>
    </div>
  ),
}));
vi.mock("@/features/search/components/FilterSidebar", () => ({
  FilterSidebar: (p: { hasDestination: boolean; onAnalyze: () => void }) => (
    <div data-testid="sidebar" data-dest={String(p.hasDestination)}>
      <button onClick={p.onAnalyze}>sidebar-analyze</button>
    </div>
  ),
}));
vi.mock("@/features/search/components/NearGroup", () => ({
  NearGroup: (p: { children: ReactNode }) => <div data-testid="near">{p.children}</div>,
}));
vi.mock("@/features/search/components/ResultCard", () => ({
  ResultCard: (p: {
    room: { id: string };
    score?: number;
    compared: boolean;
    near?: unknown;
    onToggleCompare: () => void;
    onAskLogin: () => void;
  }) => (
    <div
      data-testid="card"
      data-id={p.room.id}
      data-score={String(p.score)}
      data-compared={String(p.compared)}
      data-near={String(p.near !== undefined)}
    >
      <button onClick={p.onToggleCompare}>toggle-{p.room.id}</button>
      <button onClick={p.onAskLogin}>login-{p.room.id}</button>
    </div>
  ),
}));
vi.mock("@/features/search/components/ResultCardSkeleton", () => ({
  ResultCardSkeleton: () => <div data-testid="skeleton" />,
}));
vi.mock("@/features/search/components/SearchBox", () => ({
  SearchBox: (p: { value: string; onSubmit: () => void }) => (
    <div>
      <span data-testid="query">{p.value}</span>
      <button onClick={p.onSubmit}>search-submit</button>
    </div>
  ),
}));
vi.mock("@/features/search/components/SearchDialogs", () => ({
  SearchDialogs: (p: { open: string | null; onClose: () => void }) => (
    <div data-testid="dialogs" data-open={String(p.open)}>
      <button onClick={p.onClose}>dialogs-close</button>
    </div>
  ),
}));
vi.mock("@/features/search/components/SortMenu", () => ({
  SortMenu: () => <div data-testid="sort" />,
}));

const noFilters = (): SearchFilters => ({
  minPrice: null,
  price: null,
  districts: [],
  area: null,
  amenities: [],
  roomType: null,
});

const item = (id: string, total = 80): Item =>
  ({ room: { id }, commutes: [], evaluation: { total } }) as unknown as Item;
const nearItem = (id: string): NearItem =>
  ({
    room: { id },
    commutes: [],
    evaluation: undefined,
    near: { reason: "x" },
  }) as unknown as NearItem;

const makePage = (overrides: Record<string, unknown> = {}): Page =>
  ({
    status: "ready",
    query: "q",
    setQuery: vi.fn(),
    submit: vi.fn(),
    sort: "match",
    setSort: vi.fn(),
    sheetOpen: false,
    setSheetOpen: vi.fn(),
    dialog: null,
    setDialog: vi.fn(),
    filtersApi: { filters: noFilters(), clear: vi.fn() },
    compare: { ids: [], has: vi.fn(() => false), toggle: vi.fn(), clear: vi.fn() },
    prefs: {},
    destinations: [],
    destinationNames: null,
    changeDestination: vi.fn(),
    analysisStatus: "idle",
    fresh: false,
    topRooms: [],
    nearItems: [],
    list: [item("a"), item("b")],
    errorMessage: "Lỗi tải",
    retry: vi.fn(),
    analyze: vi.fn(),
    toggleCompare: vi.fn(),
    compareTopRooms: vi.fn(() => true),
    snapshot: { searchId: "s1", analyzed: false },
    ...overrides,
  }) as unknown as Page;

const setPage = (overrides: Record<string, unknown> = {}): Page => {
  mocks.page = makePage(overrides);
  return mocks.page;
};
const click = (name: string): void => {
  fireEvent.click(screen.getByText(name));
};

beforeEach(() => {
  mocks.navigate.mockReset();
  setPage();
});
afterEach(cleanup);

describe("SearchPage - normal", () => {
  it("shows the page heading and one card per result with the match count", () => {
    render(<SearchPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Kết quả tìm kiếm");
    expect(screen.getAllByTestId("card").map((c: HTMLElement) => c.dataset.id)).toEqual(["a", "b"]);
    expect(screen.getByText("2 phòng phù hợp")).toBeTruthy();
  });

  it("passes the evaluation score to each card", () => {
    setPage({ list: [item("a", 91)] });
    render(<SearchPage />);
    expect(screen.getByTestId("card").dataset.score).toBe("91");
  });

  it("shows skeletons and the searching text while loading", () => {
    setPage({ status: "loading" });
    render(<SearchPage />);
    expect(screen.getAllByTestId("skeleton").length).toBeGreaterThan(0);
    expect(screen.getByText("Đang tìm phòng…")).toBeTruthy();
    expect(screen.queryByTestId("card")).toBeNull();
    expect(screen.getByTestId("destbar").dataset.disabled).toBe("true");
  });

  it("shows the error message and retries when the user clicks reload", () => {
    const page = setPage({ status: "error", list: [] });
    render(<SearchPage />);
    expect(screen.getByText("Lỗi tải")).toBeTruthy();
    click("Tải lại");
    expect(page.retry).toHaveBeenCalledTimes(1);
  });

  it("shows near matches in the near group, marked as near", () => {
    setPage({ nearItems: [nearItem("n1")] });
    render(<SearchPage />);
    const near = screen.getByTestId("near");
    expect(near.querySelector("[data-id='n1']")?.getAttribute("data-near")).toBe("true");
  });

  it("labels the mobile filter button with the number of active filters", () => {
    setPage({
      filtersApi: {
        filters: { ...noFilters(), price: 5, districts: ["Q1", "Q3"] },
        clear: vi.fn(),
      },
    });
    render(<SearchPage />);
    expect(screen.getByText("Bộ lọc (3)")).toBeTruthy();
  });

  it("closes the filter sheet and starts the analysis from the sidebar", () => {
    const page = setPage();
    render(<SearchPage />);
    click("sidebar-analyze");
    expect(page.setSheetOpen).toHaveBeenCalledWith(false);
    expect(page.analyze).toHaveBeenCalledTimes(1);
  });

  it("opens the filter sheet from the mobile filter button", () => {
    const page = setPage();
    render(<SearchPage />);
    click("Bộ lọc");
    expect(page.setSheetOpen).toHaveBeenCalledWith(true);
  });

  it("toggles comparison and asks to log in from a card", () => {
    const page = setPage();
    render(<SearchPage />);
    click("toggle-a");
    click("login-b");
    expect(page.toggleCompare).toHaveBeenCalledWith("a");
    expect(page.setDialog).toHaveBeenCalledWith("login");
  });

  it("lists the selected rooms in the compare bar, finding them in results and near matches", () => {
    setPage({
      nearItems: [nearItem("n1")],
      compare: { ids: ["a", "n1"], has: vi.fn(() => true), toggle: vi.fn(), clear: vi.fn() },
    });
    render(<SearchPage />);
    expect(screen.getByTestId("comparebar").dataset.rooms).toBe("a,n1");
  });

  it("opens the compare page of the current search from the compare bar", () => {
    render(<SearchPage />);
    click("bar-view");
    expect(mocks.navigate).toHaveBeenCalledWith("/so-sanh/s1");
  });

  it("goes to the compare page when the top rooms can be compared", () => {
    render(<SearchPage />);
    click("compare-top");
    expect(mocks.page.compareTopRooms).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith("/so-sanh/s1");
  });

  it("clears the query and filters from the empty state", () => {
    const page = setPage({ list: [] });
    render(<SearchPage />);
    click("Bỏ bớt bộ lọc");
    expect(page.setQuery).toHaveBeenCalledWith("");
    expect(page.filtersApi.clear).toHaveBeenCalledTimes(1);
  });

  it("closes the dialogs by clearing the dialog state", () => {
    const page = setPage({ dialog: "login" });
    render(<SearchPage />);
    expect(screen.getByTestId("dialogs").dataset.open).toBe("login");
    click("dialogs-close");
    expect(page.setDialog).toHaveBeenCalledWith(null);
  });
});

describe("SearchPage - boundary", () => {
  it("shows the empty state, not a count of cards, when there are 0 results", () => {
    setPage({ list: [] });
    render(<SearchPage />);
    expect(screen.getByTestId("empty")).toBeTruthy();
    expect(screen.getByText("0 phòng phù hợp")).toBeTruthy();
    expect(screen.queryByTestId("card")).toBeNull();
  });

  it("shows exactly 1 card and no empty state when there is 1 result", () => {
    setPage({ list: [item("a")] });
    render(<SearchPage />);
    expect(screen.getAllByTestId("card")).toHaveLength(1);
    expect(screen.queryByTestId("empty")).toBeNull();
    expect(screen.getByText("1 phòng phù hợp")).toBeTruthy();
  });

  it("shows 4 skeleton cards while loading", () => {
    setPage({ status: "loading" });
    render(<SearchPage />);
    expect(screen.getAllByTestId("skeleton")).toHaveLength(4);
  });

  it("shows plain 'Bộ lọc' with 0 filters and a count with 1 filter", () => {
    render(<SearchPage />);
    expect(screen.getByText("Bộ lọc")).toBeTruthy();
    cleanup();
    setPage({ filtersApi: { filters: { ...noFilters(), area: 20 }, clear: vi.fn() } });
    render(<SearchPage />);
    expect(screen.getByText("Bộ lọc (1)")).toBeTruthy();
  });

  it("hides the near group with 0 near matches and shows it with 1", () => {
    render(<SearchPage />);
    expect(screen.queryByTestId("near")).toBeNull();
    cleanup();
    setPage({ nearItems: [nearItem("n1")] });
    render(<SearchPage />);
    expect(screen.getByTestId("near")).toBeTruthy();
  });

  it("tells children there is no destination with 0 destinations and one with 1", () => {
    render(<SearchPage />);
    expect(screen.getByTestId("sidebar").dataset.dest).toBe("false");
    cleanup();
    setPage({ destinations: [{ name: "A" }] });
    render(<SearchPage />);
    expect(screen.getByTestId("sidebar").dataset.dest).toBe("true");
  });

  it("renders the filter sheet only when it is open, with the result count", () => {
    render(<SearchPage />);
    expect(screen.queryByTestId("sheet")).toBeNull();
    cleanup();
    setPage({ sheetOpen: true });
    render(<SearchPage />);
    expect(screen.getByTestId("sheet").dataset.count).toBe("2");
  });

  it("passes an empty room list to the compare bar when nothing is selected", () => {
    render(<SearchPage />);
    expect(screen.getByTestId("comparebar").dataset.rooms).toBe("");
  });
});

describe("SearchPage - errors", () => {
  it("shows the error state instead of the empty state when loading failed", () => {
    setPage({ status: "error", list: [] });
    render(<SearchPage />);
    expect(screen.getByText("Lỗi tải")).toBeTruthy();
    expect(screen.queryByText(/Không tìm thấy phòng phù hợp/)).toBeNull();
  });

  it("does not navigate when fewer than two top rooms can be compared", () => {
    setPage({ compareTopRooms: vi.fn(() => false) });
    render(<SearchPage />);
    click("compare-top");
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("ignores a selected room id that is no longer in the results", () => {
    setPage({
      compare: { ids: ["gone", "a"], has: vi.fn(() => false), toggle: vi.fn(), clear: vi.fn() },
    });
    render(<SearchPage />);
    expect(screen.getByTestId("comparebar").dataset.rooms).toBe("a");
  });

  it("still opens the compare page when there is no snapshot yet", () => {
    setPage({ snapshot: null });
    render(<SearchPage />);
    click("bar-view");
    expect(mocks.navigate).toHaveBeenCalledWith("/so-sanh/none");
  });

  it("does not render stale cards while loading even if the list is not empty", () => {
    setPage({ status: "loading", list: [item("a")] });
    render(<SearchPage />);
    expect(screen.queryByTestId("card")).toBeNull();
  });

  it("fails loudly when the search hook throws", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.page = new Proxy(
      {},
      {
        get: (): never => {
          throw new Error("hook failed");
        },
      },
    ) as Page;
    expect(() => render(<SearchPage />)).toThrow("hook failed");
    spy.mockRestore();
  });
});
