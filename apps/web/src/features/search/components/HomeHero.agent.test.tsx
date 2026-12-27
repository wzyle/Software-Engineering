// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TripDestination } from "@/lib/destinations";
import type { Place } from "@/types/room";
import { HomeHero } from "./HomeHero";

const FULL_MESSAGE = "Tối đa 3 điểm đến. Hãy xóa một điểm trước khi thêm điểm mới.";
const DUPLICATE_MESSAGE = "Địa điểm này đã có trong danh sách.";
const LABEL = "Mô tả phòng bạn muốn tìm";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn<(to: string) => void>(),
  notify: vi.fn<(message: string) => void>(),
  setDestinations: vi.fn<(list: readonly unknown[]) => void>(),
  rememberSearch: vi.fn<(text: string) => void>(),
  clearHistory: vi.fn<() => void>(),
  state: {
    destinations: [] as unknown[],
    searches: [] as string[],
    places: [] as unknown[],
  },
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
}));

vi.mock("@/hooks/useToast", () => ({
  useToast: () => ({ notify: mocks.notify }),
}));

vi.mock("@/hooks/useStores", () => ({
  useChosenDestinations: () => [mocks.state.destinations, mocks.setDestinations],
  useSearchHistory: () => mocks.state.searches,
  usePlaceHistory: () => mocks.state.places,
}));

vi.mock("@/services/browserStores", () => ({
  rememberSearch: mocks.rememberSearch,
  rememberPlace: vi.fn<(place: unknown) => void>(),
  clearHistory: mocks.clearHistory,
}));

const NEW_PLACE: Place = { n: "Chợ Bến Thành", a: "Quận 1", lat: 10.77, lng: 106.69 };

vi.mock("@/components/destination/DestinationBar", () => ({
  DestinationBar: (props: { onChange: (change: unknown) => void }) => (
    <div>
      <button type="button" onClick={() => props.onChange({ kind: "add", place: NEW_PLACE })}>
        stub-add
      </button>
      <button type="button" onClick={() => props.onChange({ kind: "remove", name: "A" })}>
        stub-remove
      </button>
    </div>
  ),
}));

function dest(name: string): TripDestination {
  return { n: name, a: "addr", lat: 1, lng: 2, priority: 1 };
}

function lastTarget(): { path: string; params: URLSearchParams; hash: string } {
  const call = mocks.navigate.mock.calls.at(-1);
  if (!call) throw new Error("navigate was not called");
  const url = new URL(call[0], "http://x.test");
  return { path: url.pathname, params: url.searchParams, hash: url.hash };
}

function type(text: string): void {
  fireEvent.change(screen.getByLabelText(LABEL), { target: { value: text } });
}

function search(): void {
  fireEvent.click(screen.getByRole("button", { name: "Tìm phòng" }));
}

beforeEach(() => {
  mocks.state.destinations = [];
  mocks.state.searches = [];
  mocks.state.places = [];
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("HomeHero - normal", () => {
  it("shows the page title", () => {
    render(<HomeHero />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Tìm phòng trọ hợp với bạn");
  });

  it("shows the four quick filters, none selected at first", () => {
    render(<HomeHero />);
    for (const name of ["Giá", "Khu vực", "Diện tích", "Tiện nghi"]) {
      const chip = screen.getByRole("button", { name });
      expect(chip.getAttribute("aria-pressed")).toBe("false");
    }
  });

  it("goes to the search page with the typed text", () => {
    render(<HomeHero />);
    type("phòng gần Bách Khoa");
    search();
    const target = lastTarget();
    expect(target.path).toBe("/tim-phong");
    expect(target.params.get("q")).toBe("phòng gần Bách Khoa");
    expect(target.hash).toBe("");
  });

  it("remembers the search text when searching", () => {
    render(<HomeHero />);
    type("phòng có máy lạnh");
    search();
    expect(mocks.rememberSearch).toHaveBeenCalledWith("phòng có máy lạnh");
  });

  it("marks a quick filter as selected when clicked and unselects it on a second click", () => {
    render(<HomeHero />);
    const chip = screen.getByRole("button", { name: "Giá" });
    fireEvent.click(chip);
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(chip);
    expect(chip.getAttribute("aria-pressed")).toBe("false");
  });

  it("opens the preferences section of the search page when a quick filter is selected", () => {
    render(<HomeHero />);
    fireEvent.click(screen.getByRole("button", { name: "Khu vực" }));
    type("phòng rẻ");
    search();
    expect(lastTarget().hash).toBe("#prefs");
  });

  it("searches again when a recent search is clicked", () => {
    mocks.state.searches = ["phòng Q10"];
    render(<HomeHero />);
    fireEvent.click(screen.getByRole("button", { name: "phòng Q10" }));
    expect(lastTarget().params.get("q")).toBe("phòng Q10");
    expect(mocks.rememberSearch).toHaveBeenCalledWith("phòng Q10");
  });

  it("adds a recent place to the destinations", () => {
    mocks.state.places = [NEW_PLACE];
    mocks.state.destinations = [dest("A")];
    render(<HomeHero />);
    fireEvent.click(screen.getByRole("button", { name: "Chợ Bến Thành" }));
    expect(mocks.setDestinations).toHaveBeenCalledWith([dest("A"), { ...NEW_PLACE, priority: 1 }]);
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("saves the destinations when the destination bar adds a place", () => {
    render(<HomeHero />);
    fireEvent.click(screen.getByText("stub-add"));
    expect(mocks.setDestinations).toHaveBeenCalledWith([{ ...NEW_PLACE, priority: 1 }]);
  });

  it("saves the destinations when the destination bar removes a place", () => {
    mocks.state.destinations = [dest("A"), dest("B")];
    render(<HomeHero />);
    fireEvent.click(screen.getByText("stub-remove"));
    expect(mocks.setDestinations).toHaveBeenCalledWith([dest("B")]);
  });

  it("clears the history when the clear button is clicked", () => {
    mocks.state.searches = ["x"];
    render(<HomeHero />);
    fireEvent.click(screen.getByRole("button", { name: "Xóa lịch sử" }));
    expect(mocks.clearHistory).toHaveBeenCalledTimes(1);
  });
});

describe("HomeHero - boundary", () => {
  it("searches with an empty query when the box is empty", () => {
    render(<HomeHero />);
    search();
    expect(lastTarget().path).toBe("/tim-phong");
    expect(lastTarget().params.get("q")).toBe("");
    expect(mocks.rememberSearch).toHaveBeenCalledWith("");
  });

  it("trims a query made only of spaces to empty", () => {
    render(<HomeHero />);
    type("   ");
    search();
    expect(lastTarget().params.get("q")).toBe("");
  });

  it("trims spaces around the query", () => {
    render(<HomeHero />);
    type("  phòng Q1  ");
    search();
    expect(lastTarget().params.get("q")).toBe("phòng Q1");
    expect(mocks.rememberSearch).toHaveBeenCalledWith("phòng Q1");
  });

  it("keeps a one-character query", () => {
    render(<HomeHero />);
    type("a");
    search();
    expect(lastTarget().params.get("q")).toBe("a");
  });

  it("adds a recent place when there are two destinations (one below the limit of three)", () => {
    mocks.state.places = [NEW_PLACE];
    mocks.state.destinations = [dest("A"), dest("B")];
    render(<HomeHero />);
    fireEvent.click(screen.getByRole("button", { name: "Chợ Bến Thành" }));
    expect(mocks.setDestinations).toHaveBeenCalledTimes(1);
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("refuses a recent place when there are already three destinations", () => {
    mocks.state.places = [NEW_PLACE];
    mocks.state.destinations = [dest("A"), dest("B"), dest("C")];
    render(<HomeHero />);
    fireEvent.click(screen.getByRole("button", { name: "Chợ Bến Thành" }));
    expect(mocks.setDestinations).not.toHaveBeenCalled();
    expect(mocks.notify).toHaveBeenCalledWith(FULL_MESSAGE);
  });

  it("does not add a destination when the destination bar adds with three already chosen", () => {
    mocks.state.destinations = [dest("A"), dest("B"), dest("C")];
    render(<HomeHero />);
    fireEvent.click(screen.getByText("stub-add"));
    expect(mocks.setDestinations).toHaveBeenCalledWith([dest("A"), dest("B"), dest("C")]);
  });

  it("hides the history section when there are no recent searches or places", () => {
    render(<HomeHero />);
    expect(screen.queryByRole("button", { name: "Xóa lịch sử" })).toBeNull();
  });

  it("shows only the recent searches group when there are no recent places", () => {
    mocks.state.searches = ["x"];
    render(<HomeHero />);
    expect(screen.getByRole("group", { name: "Tìm gần đây" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Địa điểm gần đây" })).toBeNull();
  });
});

describe("HomeHero - errors", () => {
  it("tells the user the place is already in the list when a duplicate recent place is clicked", () => {
    mocks.state.places = [NEW_PLACE];
    mocks.state.destinations = [dest("Chợ Bến Thành")];
    render(<HomeHero />);
    fireEvent.click(screen.getByRole("button", { name: "Chợ Bến Thành" }));
    expect(mocks.notify).toHaveBeenCalledWith(DUPLICATE_MESSAGE);
    expect(mocks.setDestinations).not.toHaveBeenCalled();
  });

  it("reports a duplicate, not a full list, when the place is already among three destinations", () => {
    mocks.state.places = [NEW_PLACE];
    mocks.state.destinations = [dest("Chợ Bến Thành"), dest("B"), dest("C")];
    render(<HomeHero />);
    fireEvent.click(screen.getByRole("button", { name: "Chợ Bến Thành" }));
    expect(mocks.notify).toHaveBeenCalledWith(DUPLICATE_MESSAGE);
    expect(mocks.notify).not.toHaveBeenCalledWith(FULL_MESSAGE);
  });

  it("does not navigate before the user searches", () => {
    render(<HomeHero />);
    type("abc");
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(mocks.rememberSearch).not.toHaveBeenCalled();
  });

  it("encodes special characters in the query so the address stays valid", () => {
    render(<HomeHero />);
    type("a&b=c#d");
    search();
    const target = lastTarget();
    expect(target.params.get("q")).toBe("a&b=c#d");
    expect(target.hash).toBe("");
  });

  it("keeps the typed text out of the destinations when the destination store rejects nothing", () => {
    render(<HomeHero />);
    type("abc");
    expect(mocks.setDestinations).not.toHaveBeenCalled();
  });
});
