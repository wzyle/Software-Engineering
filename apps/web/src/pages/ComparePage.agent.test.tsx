import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CompareMapDialog } from "@/features/map/components/CompareMapDialog";
import { ToastContext } from "@/hooks/useToast";
import { ApiError } from "@/lib/apiError";
import { compareStore, destinationsStore, lastSearchStore } from "@/services/browserStores";
import type {
  changeDestinations,
  compareRooms,
  CompareResponse,
  createSearch,
  readSearch,
  SearchResponse,
} from "@/services/searchApi";
import { ComparePage } from "./ComparePage";

type ComparedRoom = CompareResponse["rooms"][number];
type SearchDestination = SearchResponse["destinations"][number];
type Summary = NonNullable<CompareResponse["summary"]>;
type UnavailableReason = CompareResponse["unavailableRooms"][number]["reason"];

const mocks = vi.hoisted(() => ({
  readSearch: vi.fn<typeof readSearch>(),
  createSearch: vi.fn<typeof createSearch>(),
  compareRooms: vi.fn<typeof compareRooms>(),
  changeDestinations: vi.fn<typeof changeDestinations>(),
  place: { n: "Nơi mới", a: "Địa chỉ mới", lat: 10.79, lng: 106.71 },
}));

vi.mock("@/services/searchApi", async (importOriginal: () => Promise<object>) => ({
  ...(await importOriginal()),
  readSearch: mocks.readSearch,
  createSearch: mocks.createSearch,
  compareRooms: mocks.compareRooms,
  changeDestinations: mocks.changeDestinations,
}));
// Draws a Leaflet map, and has its own tests.
vi.mock("@/features/map/components/CompareMapDialog", () => ({
  CompareMapDialog: ({
    rooms,
    focusId,
    onClose,
    onAddDestination,
  }: ComponentProps<typeof CompareMapDialog>) => (
    <div role="dialog" aria-label="Bản đồ so sánh">
      <span data-testid="map-rooms">{rooms.map(({ id }) => id).join(",")}</span>
      <span data-testid="map-focus">{focusId ?? "none"}</span>
      <button onClick={onClose}>close map</button>
      <button onClick={() => onAddDestination(mocks.place)}>add place</button>
    </div>
  ),
}));

const id = (n: number) => `665f1c2a9b1e4a0012ab350${n}`;
const ids = (count: number) => [1, 2, 3, 4, 5].slice(0, count).map(id);
const nameOf = (roomId: string) => `Phòng số ${roomId.slice(-1)}`;
const LAST_SEARCH = "665f1c2a9b1e4a0012ab9999";

function comparedRoom(roomId: string, amenities: string[] = []): ComparedRoom {
  return {
    room: {
      id: roomId,
      title: nameOf(roomId),
      address: "12 Võ Văn Ngân",
      district: "Thủ Đức",
      price: 3800000,
      area: 25,
      amenities,
      images: [],
      lat: 10.85,
      lng: 106.77,
      status: "AVAILABLE",
      rules: [],
      fees: { electricity: 3500, water: 100000, internet: 0, parking: 0 },
      depositMonths: 1,
      dimensions: "5 x 5 m",
      roomType: "PHONG_TRO",
      pros: "",
      cons: "",
      host: { name: "Cô Lan", phone: "0900000123", zalo: null },
      source: { name: "Trang tin A", url: "" },
      updatedAt: "2026-12-20T01:30:00.000Z",
    },
    commutes: [],
    evaluation: null,
  };
}

const destination = (name: string): SearchDestination => ({
  name,
  address: `Địa chỉ ${name}`,
  lat: 10.8,
  lng: 106.7,
  priority: 1,
});
const destinationList = (count: number) =>
  ["Trường A", "Trường B", "Trường C"].slice(0, count).map(destination);
/** The same destination in the shape the page works with. */
const chosen = (name: string) => ({
  n: name,
  a: `Địa chỉ ${name}`,
  lat: 10.8,
  lng: 106.7,
  priority: 1,
});

function search(
  searchId: string,
  roomIds: readonly string[],
  extra: Partial<SearchResponse> = {},
): SearchResponse {
  return {
    searchId,
    parsed: {
      budget: null,
      priceRange: null,
      district: [],
      amenities: [],
      roomType: null,
      minArea: null,
      destinations: [],
    },
    destinations: [],
    analyzed: false,
    results: roomIds.map((roomId: string) => ({
      room: comparedRoom(roomId).room,
      commutes: [],
      evaluation: null,
    })),
    nearMatches: [],
    ...extra,
  };
}

const summaryOf = (bestPrice: string, extra: Partial<Summary> = {}): Summary => ({
  bestOverall: null,
  bestPrice,
  bestCommute: null,
  explanation: null,
  ...extra,
});

/** What the API answers when every requested room is available. */
const allAvailable = (roomIds: readonly string[]): CompareResponse => ({
  rooms: roomIds.map((roomId: string) => comparedRoom(roomId)),
  unavailableRooms: [],
  summary: summaryOf(roomIds[0] ?? ""),
});

const notify = vi.fn<(message: string) => void>();
const scrollIntoView = vi.fn<(this: Element, options?: unknown) => void>();
const originalScroll = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView");

function Where() {
  const { pathname, search: query } = useLocation();
  return <output data-testid="where">{pathname + query}</output>;
}

const PATH = "/so-sanh";
const WITH_SEARCH = `${PATH}?searchId=s1`;
const open = (path = WITH_SEARCH) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ToastContext.Provider value={{ notify }}>
        <Routes>
          <Route path={PATH} element={<ComparePage />} />
          <Route path="*" element={null} />
        </Routes>
        <Where />
      </ToastContext.Provider>
    </MemoryRouter>,
  );

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const click = (name: string) => fireEvent.click(button(name));
const where = () => new URL(screen.getByTestId("where").textContent ?? "", "http://test.local");
const column = (n: number) => screen.findByRole("article", { name: nameOf(id(n)) });
const columnNames = () =>
  screen
    .queryAllByRole("article")
    .map((article: HTMLElement) => article.getAttribute("aria-label"));
const unavailable = () => screen.findByRole("status", { name: "Phòng không so sánh được" });
const CHOOSE_TWO = "Chọn ít nhất 2 phòng khả dụng để so sánh.";
const LOAD_FAILED = "Chưa tải được kết quả so sánh.";

async function openMap() {
  await column(1);
  // The first button is the one of the page; each column has its own below it.
  fireEvent.click(screen.getAllByRole("button", { name: "Xem bản đồ" })[0] as HTMLElement);
}

beforeEach(() => {
  vi.resetAllMocks();
  Element.prototype.scrollIntoView = scrollIntoView;
  mocks.readSearch.mockImplementation(async (searchId: string) => search(searchId, ids(5)));
  mocks.createSearch.mockImplementation(async () => search("s-browse", ids(5)));
  mocks.compareRooms.mockImplementation(async (_searchId: string, roomIds: readonly string[]) =>
    allAvailable(roomIds),
  );
  mocks.changeDestinations.mockImplementation(async () => search("s2", ids(5)));
  compareStore.set([]);
  destinationsStore.set([]);
  lastSearchStore.set(null);
});

afterEach(() => {
  cleanup();
  if (originalScroll) Object.defineProperty(Element.prototype, "scrollIntoView", originalScroll);
  else Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

describe("ComparePage - normal", () => {
  it("compares the selected rooms within the search in the address", async () => {
    compareStore.set(ids(2));
    open();
    await column(1);
    expect(columnNames()).toEqual([nameOf(id(1)), nameOf(id(2))]);
    expect(mocks.readSearch).toHaveBeenCalledWith("s1", expect.anything());
    expect(mocks.compareRooms).toHaveBeenCalledWith("s1", ids(2), expect.anything());
    expect(mocks.createSearch).not.toHaveBeenCalled();
  });

  it("shows a placeholder while the rooms are loading", async () => {
    compareStore.set(ids(2));
    open();
    expect(screen.getByRole("status", { name: "Đang tải phòng so sánh" })).toBeTruthy();
    await column(1);
    expect(screen.queryByRole("status", { name: "Đang tải phòng so sánh" })).toBeNull();
  });

  it("prefers the search in the address over the last search", async () => {
    lastSearchStore.set(LAST_SEARCH);
    compareStore.set(ids(2));
    open();
    await column(1);
    expect(mocks.readSearch).toHaveBeenCalledTimes(1);
    expect(mocks.readSearch).toHaveBeenCalledWith("s1", expect.anything());
  });

  it("uses the last search when the address has none", async () => {
    lastSearchStore.set(LAST_SEARCH);
    compareStore.set(ids(2));
    open(PATH);
    await column(1);
    expect(mocks.compareRooms).toHaveBeenCalledWith(LAST_SEARCH, ids(2), expect.anything());
    expect(mocks.createSearch).not.toHaveBeenCalled();
  });

  it("creates a browse search when there is no search at all", async () => {
    compareStore.set(ids(2));
    open(PATH);
    await column(1);
    expect(mocks.readSearch).not.toHaveBeenCalled();
    expect(mocks.createSearch.mock.calls[0]?.[0]).toEqual({
      budget: 1_000_000_000,
      destinations: [],
    });
    expect(mocks.compareRooms).toHaveBeenCalledWith("s-browse", ids(2), expect.anything());
  });

  it("browses with the same destinations when the last search lacks a selected room", async () => {
    lastSearchStore.set(LAST_SEARCH);
    mocks.readSearch.mockResolvedValue(
      search(LAST_SEARCH, [id(1)], { destinations: destinationList(1) }),
    );
    compareStore.set(ids(2));
    open(PATH);
    await column(1);
    expect(mocks.createSearch.mock.calls[0]?.[0].destinations).toEqual(destinationList(1));
    expect(mocks.compareRooms).toHaveBeenCalledWith("s-browse", ids(2), expect.anything());
  });

  it("can compare a near match of the search", async () => {
    mocks.readSearch.mockResolvedValue(
      search("s1", [id(1)], {
        nearMatches: [
          {
            room: comparedRoom(id(2)).room,
            commutes: [],
            evaluation: null,
            overBudget: 100000,
            closerByMinutes: 10,
          },
        ],
      }),
    );
    compareStore.set(ids(2));
    open();
    await column(2);
    expect(mocks.compareRooms).toHaveBeenCalledWith("s1", ids(2), expect.anything());
  });

  it("marks the cheapest, closest and recommended rooms and shows the summary", async () => {
    mocks.compareRooms.mockResolvedValue({
      rooms: ids(3).map((roomId: string): ComparedRoom => ({
        ...comparedRoom(roomId),
        evaluation: { total: 80, label: "Phù hợp", criteriaMet: 0, criteria: [] },
      })),
      unavailableRooms: [],
      summary: summaryOf(id(1), {
        bestCommute: id(2),
        bestOverall: id(3),
        explanation: "Phòng số 3 cân bằng nhất.",
      }),
    });
    compareStore.set(ids(3));
    open();
    const tags = ["Rẻ nhất", "Gần nhất", "Khuyên chọn"];
    for (const [index, own] of tags.entries()) {
      const room = within(await column(index + 1));
      const shown = tags.filter((tag: string) => room.queryByText(tag));
      expect(shown).toEqual([own]);
    }
    expect(screen.getByRole("heading", { name: "Kết quả so sánh" })).toBeTruthy();
    expect(screen.getByText("Phòng số 3 cân bằng nhất.")).toBeTruthy();
  });

  it("lists the amenities of all rooms in every column and marks the missing ones", async () => {
    mocks.compareRooms.mockResolvedValue({
      ...allAvailable(ids(2)),
      rooms: [comparedRoom(id(1), ["Máy lạnh", "Wifi"]), comparedRoom(id(2), ["Wifi", "Ban công"])],
    });
    compareStore.set(ids(2));
    open();
    for (const [n, name] of [
      [1, "Ban công"],
      [2, "Máy lạnh"],
    ] as const) {
      const items = within(await column(n)).getAllByRole("listitem");
      expect(items).toHaveLength(3);
      const missing = items.filter((item: HTMLElement) =>
        item.textContent?.includes("(tin đăng không ghi)"),
      );
      expect(missing).toHaveLength(1);
      expect(missing[0]?.textContent).toContain(name);
    }
  });

  it.each<[string, string]>([
    ["Tập trung di chuyển", "commute"],
    ["Chỉ xem tiện ích", "amen"],
  ])("scrolls to the matching section in the view %s", async (label: string, section: string) => {
    compareStore.set(ids(2));
    open();
    await column(1);
    const radio = screen.getByRole("radio", { name: label });
    fireEvent.click(radio);
    expect(radio.getAttribute("aria-checked")).toBe("true");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect((scrollIntoView.mock.contexts[0] as Element).getAttribute("data-sec")).toBe(section);
  });

  it("returns to the full view without scrolling", async () => {
    compareStore.set(ids(2));
    open();
    await column(1);
    fireEvent.click(screen.getByRole("radio", { name: "Chỉ xem tiện ích" }));
    scrollIntoView.mockClear();
    const all = screen.getByRole("radio", { name: "Tất cả thông số" });
    fireEvent.click(all);
    expect(all.getAttribute("aria-checked")).toBe("true");
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("removes one room and compares the others again", async () => {
    compareStore.set(ids(3));
    open();
    await column(1);
    click(`Bỏ ${nameOf(id(1))} khỏi so sánh`);
    await waitFor(() => expect(columnNames()).toEqual([nameOf(id(2)), nameOf(id(3))]));
    expect(compareStore.getSnapshot()).toEqual([id(2), id(3)]);
    expect(mocks.compareRooms).toHaveBeenLastCalledWith("s1", [id(2), id(3)], expect.anything());
  });

  it("clears the whole comparison", async () => {
    compareStore.set(ids(2));
    open();
    await column(1);
    click("Xóa tất cả");
    expect(await screen.findByText(CHOOSE_TWO)).toBeTruthy();
    expect(compareStore.getSnapshot()).toEqual([]);
    expect(screen.queryByRole("button", { name: "Xóa tất cả" })).toBeNull();
  });

  it("adds a room of the search from the dialog", async () => {
    compareStore.set(ids(2));
    open();
    await column(1);
    click("Thêm phòng");
    const dialog = within(screen.getByRole("dialog", { name: "Thêm phòng để so sánh" }));
    expect(dialog.getAllByRole("checkbox")).toHaveLength(5);
    fireEvent.click(dialog.getByRole("checkbox", { name: /Phòng số 3/ }));
    expect(compareStore.getSnapshot()).toEqual(ids(3));
    await column(3);
    click("Xong");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the map of all rooms without a focused room, then closes it", async () => {
    compareStore.set(ids(2));
    open();
    await openMap();
    expect(screen.getByTestId("map-rooms").textContent).toBe(ids(2).join(","));
    expect(screen.getByTestId("map-focus").textContent).toBe("none");
    click("close map");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the map focused on the room of the column", async () => {
    compareStore.set(ids(2));
    open();
    fireEvent.click(within(await column(2)).getByRole("button", { name: "Xem bản đồ" }));
    expect(screen.getByTestId("map-focus").textContent).toBe(id(2));
  });

  it("links back to the same search with its sentence and filters", async () => {
    compareStore.set(ids(2));
    open(`${WITH_SEARCH}&q=gan+truong&filters=wifi`);
    await column(1);
    const href = screen.getByRole("link", { name: "Quay lại tìm kiếm" }).getAttribute("href");
    const url = new URL(href ?? "", "http://test.local");
    expect(url.pathname).toBe("/tim-phong");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      searchId: "s1",
      q: "gan truong",
      filters: "wifi",
    });
  });

  it("saves a removed destination and moves to the updated search, keeping the query", async () => {
    mocks.readSearch.mockImplementation(async (searchId: string) =>
      search(searchId, ids(5), { destinations: destinationList(2) }),
    );
    compareStore.set(ids(2));
    open(`${WITH_SEARCH}&q=abc`);
    await column(1);
    click("Bỏ điểm đến Trường A");
    await waitFor(() =>
      expect(Object.fromEntries(where().searchParams)).toEqual({ searchId: "s2", q: "abc" }),
    );
    expect(mocks.changeDestinations).toHaveBeenCalledWith("s1", [chosen("Trường B")]);
    expect(notify).toHaveBeenCalledWith("Đã cập nhật điểm đến");
    await waitFor(() =>
      expect(mocks.compareRooms).toHaveBeenLastCalledWith("s2", ids(2), expect.anything()),
    );
    await column(1);
  });

  it("loads the comparison again when the updated search keeps the same id", async () => {
    mocks.readSearch.mockResolvedValue(search("s1", ids(5), { destinations: destinationList(1) }));
    mocks.changeDestinations.mockResolvedValue(search("s1", ids(5)));
    compareStore.set(ids(2));
    open();
    await column(1);
    click("Bỏ điểm đến Trường A");
    await waitFor(() => expect(mocks.compareRooms).toHaveBeenCalledTimes(2));
    expect(mocks.readSearch).toHaveBeenCalledTimes(2);
    expect(where().searchParams.get("searchId")).toBe("s1");
    await column(1);
  });
});

describe("ComparePage - boundary", () => {
  it("asks for rooms and calls no service with zero rooms and no search", async () => {
    open(PATH);
    expect(await screen.findByText(CHOOSE_TWO)).toBeTruthy();
    await act(async () => {});
    expect(mocks.readSearch).not.toHaveBeenCalled();
    expect(mocks.createSearch).not.toHaveBeenCalled();
    expect(mocks.compareRooms).not.toHaveBeenCalled();
    expect(button("Thêm phòng").disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Xóa tất cả" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xem bản đồ" })).toBeNull();
  });

  it.each([0, 1])("does not compare %i rooms (below the minimum of 2)", async (count: number) => {
    compareStore.set(ids(count));
    open();
    await waitFor(() => expect(button("Thêm phòng").disabled).toBe(false));
    expect(screen.getByText(CHOOSE_TWO)).toBeTruthy();
    expect(columnNames()).toEqual([]);
    expect(mocks.compareRooms).not.toHaveBeenCalled();
    click("Tìm phòng");
    expect(where().pathname + where().search).toBe("/tim-phong?searchId=s1");
  });

  it.each([2, 3, 4])("compares %i rooms and shows the count", async (count: number) => {
    compareStore.set(ids(count));
    open();
    await column(count);
    expect(columnNames()).toEqual(ids(count).map(nameOf));
    expect(screen.getByText(`${count}/4 phòng`)).toBeTruthy();
  });

  it("goes back to the empty state when 2 rooms become 1", async () => {
    compareStore.set(ids(2));
    open();
    await column(1);
    click(`Bỏ ${nameOf(id(1))} khỏi so sánh`);
    expect(await screen.findByText(CHOOSE_TWO)).toBeTruthy();
    expect(mocks.compareRooms).toHaveBeenCalledTimes(1);
  });

  it.each<[number, boolean]>([
    [3, false],
    [4, true],
  ])(
    "with %i rooms selected, blocking another room in the dialog is %s",
    async (count: number, blocked: boolean) => {
      compareStore.set(ids(count));
      open();
      await column(1);
      click("Thêm phòng");
      const other = screen.getByRole<HTMLInputElement>("checkbox", { name: /Phòng số 5/ });
      expect(other.disabled).toBe(blocked);
    },
  );

  it("says so when the search has zero rooms to add", async () => {
    mocks.readSearch.mockResolvedValue(search("s1", []));
    open();
    await waitFor(() => expect(button("Thêm phòng").disabled).toBe(false));
    click("Thêm phòng");
    expect(screen.getByText("Lượt tìm này chưa có phòng nào.")).toBeTruthy();
  });

  it.each([0, 1, 3])("shows all destinations of a search with %i", async (count: number) => {
    mocks.readSearch.mockResolvedValue(
      search("s1", ids(5), { destinations: destinationList(count) }),
    );
    compareStore.set(ids(2));
    open();
    await column(1);
    expect(screen.queryAllByRole("button", { name: /^Bỏ điểm đến/ })).toHaveLength(count);
  });

  it("adds a 3rd destination from the map (max)", async () => {
    mocks.readSearch.mockResolvedValue(search("s1", ids(5), { destinations: destinationList(2) }));
    compareStore.set(ids(2));
    open();
    await openMap();
    click("add place");
    await waitFor(() => expect(notify).toHaveBeenCalledWith("Đã cập nhật điểm đến"));
    expect(mocks.changeDestinations).toHaveBeenCalledWith("s1", [
      chosen("Trường A"),
      chosen("Trường B"),
      { ...mocks.place, priority: 1 },
    ]);
  });

  it("refuses a 4th destination from the map (max + 1)", async () => {
    mocks.readSearch.mockResolvedValue(search("s1", ids(5), { destinations: destinationList(3) }));
    compareStore.set(ids(2));
    open();
    await openMap();
    click("add place");
    expect(mocks.changeDestinations).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      "Tối đa 3 điểm đến. Hãy xóa một điểm trước khi thêm điểm mới.",
    );
  });
});

describe("ComparePage - errors", () => {
  it.each<[UnavailableReason, string]>([
    ["RENTED", "Đã được thuê"],
    ["REMOVED", "Tin đăng đã gỡ"],
    ["NOT_FOUND", "Không còn tồn tại"],
  ])(
    "explains a %s room and gives no conclusion for the one left",
    async (reason: UnavailableReason, message: string) => {
      mocks.compareRooms.mockResolvedValue({
        rooms: [comparedRoom(id(1))],
        unavailableRooms: [{ roomId: id(2), reason }],
        summary: null,
      });
      compareStore.set(ids(2));
      open();
      const item = within(await unavailable()).getByRole("listitem");
      expect(item.textContent).toContain(nameOf(id(2)));
      expect(item.textContent).toContain(message);
      expect(columnNames()).toEqual([nameOf(id(1))]);
      expect(screen.getByText(/Chỉ còn một phòng khả dụng/)).toBeTruthy();
      expect(screen.queryByRole("heading", { name: "Kết quả so sánh" })).toBeNull();
    },
  );

  it("asks for other rooms when every selected room is unavailable", async () => {
    mocks.compareRooms.mockResolvedValue({
      rooms: [],
      unavailableRooms: ids(2).map((roomId: string) => ({ roomId, reason: "RENTED" as const })),
      summary: null,
    });
    compareStore.set(ids(2));
    open();
    expect(within(await unavailable()).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText(CHOOSE_TWO)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Xem bản đồ" })).toBeNull();
  });

  it("leaves out a room outside the search in the address, and can deselect it", async () => {
    mocks.readSearch.mockResolvedValue(search("s1", ids(2)));
    compareStore.set(ids(3));
    open();
    const section = within(await unavailable());
    expect(section.getByRole("listitem").textContent).toContain("Phòng …ab3503");
    expect(section.getByRole("listitem").textContent).toContain("Không thuộc lượt tìm này");
    expect(mocks.compareRooms).toHaveBeenCalledWith("s1", ids(2), expect.anything());
    expect(mocks.createSearch).not.toHaveBeenCalled();
    fireEvent.click(section.getByRole("button", { name: "Bỏ chọn" }));
    expect(compareStore.getSnapshot()).toEqual(ids(2));
    await column(1);
    expect(screen.queryByText("Phòng không so sánh được")).toBeNull();
  });

  it("replaces a last search that no longer exists with a browse search", async () => {
    lastSearchStore.set(LAST_SEARCH);
    mocks.readSearch.mockRejectedValue(new ApiError(404, "NOT_FOUND"));
    compareStore.set(ids(2));
    open(PATH);
    await column(1);
    expect(mocks.compareRooms).toHaveBeenCalledWith("s-browse", ids(2), expect.anything());
  });

  it("reports an expired search in the address instead of replacing it", async () => {
    mocks.readSearch.mockRejectedValue(new ApiError(404, "NOT_FOUND"));
    compareStore.set(ids(2));
    open();
    expect(await screen.findByText("Lượt tìm hoặc phòng này không còn tồn tại.")).toBeTruthy();
    expect(mocks.createSearch).not.toHaveBeenCalled();
    expect(button("Thêm phòng").disabled).toBe(true);
  });

  it("reports a server failure of the last search instead of replacing it", async () => {
    lastSearchStore.set(LAST_SEARCH);
    mocks.readSearch.mockRejectedValue(new ApiError(500));
    compareStore.set(ids(2));
    open(PATH);
    expect(await screen.findByText(LOAD_FAILED)).toBeTruthy();
    expect(mocks.createSearch).not.toHaveBeenCalled();
  });

  it("reports a browse search that fails", async () => {
    mocks.createSearch.mockRejectedValue(new TypeError("Failed to fetch"));
    compareStore.set(ids(2));
    open(PATH);
    expect(await screen.findByText(LOAD_FAILED)).toBeTruthy();
    expect(mocks.compareRooms).not.toHaveBeenCalled();
  });

  it.each<[string, unknown, string | RegExp]>([
    ["the network fails", new TypeError("Failed to fetch"), LOAD_FAILED],
    ["the server fails", new ApiError(500), LOAD_FAILED],
    ["the selection is refused", new ApiError(422), /chỉ so sánh 2 đến 4 phòng khác nhau/],
  ])(
    "shows an error and recovers on reload when %s",
    async (_case: string, error: unknown, message: string | RegExp) => {
      mocks.compareRooms.mockRejectedValueOnce(error);
      compareStore.set(ids(2));
      open();
      expect(await screen.findByText(message)).toBeTruthy();
      expect(columnNames()).toEqual([]);
      click("Tải lại");
      await column(1);
      expect(screen.queryByText(message)).toBeNull();
      expect(compareStore.getSnapshot()).toEqual(ids(2));
    },
  );

  it("keeps the current search when saving a destination fails", async () => {
    mocks.readSearch.mockResolvedValue(search("s1", ids(5), { destinations: destinationList(1) }));
    mocks.changeDestinations.mockRejectedValue(new TypeError("Failed to fetch"));
    compareStore.set(ids(2));
    open();
    await column(1);
    click("Bỏ điểm đến Trường A");
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith("Chưa cập nhật được điểm đến. Vui lòng thử lại."),
    );
    expect(where().searchParams.get("searchId")).toBe("s1");
    await waitFor(() => expect(button("Bỏ điểm đến Trường A").disabled).toBe(false));
    expect(columnNames()).toHaveLength(2);
  });

  it("locks the destinations while a change is being saved", async () => {
    mocks.readSearch.mockImplementation(async (searchId: string) =>
      search(searchId, ids(5), { destinations: destinationList(2) }),
    );
    let finish: (value: SearchResponse) => void = () => {};
    mocks.changeDestinations.mockReturnValue(
      new Promise<SearchResponse>((resolve: (value: SearchResponse) => void) => {
        finish = resolve;
      }),
    );
    compareStore.set(ids(2));
    open();
    await column(1);
    click("Bỏ điểm đến Trường A");
    expect(button("Bỏ điểm đến Trường B").disabled).toBe(true);
    click("Bỏ điểm đến Trường B");
    expect(mocks.changeDestinations).toHaveBeenCalledTimes(1);
    await act(async () => finish(search("s2", ids(5))));
    await waitFor(() => expect(button("Bỏ điểm đến Trường B").disabled).toBe(false));
  });

  it("does not save a place from the map that is already a destination", async () => {
    mocks.readSearch.mockResolvedValue(
      search("s1", ids(5), { destinations: [destination(mocks.place.n)] }),
    );
    compareStore.set(ids(2));
    open();
    await openMap();
    click("add place");
    expect(mocks.changeDestinations).not.toHaveBeenCalled();
    expect(mocks.createSearch).not.toHaveBeenCalled();
  });

  it("ignores a late answer for an older selection", async () => {
    let finish: (value: CompareResponse) => void = () => {};
    mocks.compareRooms.mockReturnValueOnce(
      new Promise<CompareResponse>((resolve: (value: CompareResponse) => void) => {
        finish = resolve;
      }),
    );
    compareStore.set(ids(2));
    open();
    await waitFor(() => expect(mocks.compareRooms).toHaveBeenCalledTimes(1));
    act(() => compareStore.set([id(3), id(4)]));
    await column(3);
    await act(async () => finish(allAvailable(ids(2))));
    expect(columnNames()).toEqual([nameOf(id(3)), nameOf(id(4))]);
  });
});
