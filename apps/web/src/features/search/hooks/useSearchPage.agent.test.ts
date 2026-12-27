// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiError";
import { DEFAULT_PREFERENCES } from "@/lib/scoring";
import { roomId } from "@/lib/roomId";
import {
  appliedStore,
  compareStore,
  destinationsStore,
  lastSearchStore,
  preferencesStore,
} from "@/services/browserStores";
import type { SearchResponse } from "@/services/searchApi";
import { BROWSE_BUDGET } from "../searchRequest";
import { useSearchPage } from "./useSearchPage";

const mocks = vi.hoisted(() => ({
  params: new URLSearchParams(),
  hash: "",
  setParams: vi.fn<(next: URLSearchParams, options?: { replace?: boolean }) => void>(),
  notify: vi.fn<(message: string) => void>(),
  createSearch: vi.fn<(body: unknown, signal?: AbortSignal) => Promise<unknown>>(),
  readSearch: vi.fn<(id: string, signal?: AbortSignal) => Promise<unknown>>(),
  changeDestinations: vi.fn<(id: string, list: unknown) => Promise<unknown>>(),
  suggestPlaces: vi.fn<(query: string) => Promise<unknown[]>>(),
}));

vi.mock("react-router-dom", () => ({
  useSearchParams: (): [URLSearchParams, typeof mocks.setParams] => [mocks.params, mocks.setParams],
  useLocation: (): { hash: string } => ({ hash: mocks.hash }),
}));

vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ notify: mocks.notify }) }));

vi.mock("@/services/searchApi", async (importOriginal: () => Promise<Record<string, unknown>>) => ({
  ...(await importOriginal()),
  createSearch: mocks.createSearch,
  readSearch: mocks.readSearch,
  changeDestinations: mocks.changeDestinations,
  suggestPlaces: mocks.suggestPlaces,
}));

const ID_A = roomId(1);
const ID_B = roomId(2);
const ID_C = roomId(3);
const ID_D = roomId(4);
const ID_E = roomId(5);
const SEARCH_ID = roomId(9);

function room(id: string, price: number, evaluated = false): SearchResponse["results"][number] {
  return {
    room: {
      id,
      title: `Room ${id.slice(-3)}`,
      address: "1 Test street",
      district: "Quận 10",
      price,
      area: 20,
      amenities: [],
      images: [],
      lat: 10.77,
      lng: 106.66,
      status: "AVAILABLE",
    },
    commutes: [],
    evaluation: evaluated ? { total: 80, label: "Phù hợp", criteriaMet: 0, criteria: [] } : null,
  };
}

function response(
  overrides: Partial<SearchResponse> & { prices?: number[]; evaluated?: boolean } = {},
): SearchResponse {
  const { prices = [], evaluated = false, ...rest } = overrides;
  return {
    searchId: SEARCH_ID,
    parsed: {
      budget: 4_000_000,
      priceRange: null,
      district: [],
      amenities: [],
      roomType: null,
      minArea: null,
      destinations: [],
    },
    destinations: [],
    analyzed: false,
    results: prices.map((price, index) => room(roomId(index + 1), price, evaluated)),
    nearMatches: [],
    ...rest,
  };
}

function open(search: string, hash = "") {
  mocks.params = new URLSearchParams(search);
  mocks.hash = hash;
  return renderHook(() => useSearchPage());
}

async function openReady(search = "q=phong+tro", data: SearchResponse = response()) {
  mocks.createSearch.mockResolvedValue(data);
  const view = open(search);
  await waitFor(() => expect(view.result.current.status).toBe("ready"));
  return view;
}

beforeEach(() => {
  mocks.setParams.mockReset();
  mocks.notify.mockReset();
  mocks.createSearch.mockReset();
  mocks.readSearch.mockReset();
  mocks.changeDestinations.mockReset();
  mocks.suggestPlaces.mockReset();
  compareStore.set([]);
  destinationsStore.set([]);
  lastSearchStore.set(null);
  appliedStore.set(null);
  preferencesStore.set(DEFAULT_PREFERENCES);
});

afterEach(cleanup);

describe("useSearchPage normal use", () => {
  it("searches the sentence from the address and shows the results", async () => {
    const { result } = await openReady("q=phong+tro", response({ prices: [3_000_000, 2_000_000] }));
    expect(mocks.createSearch).toHaveBeenCalledTimes(1);
    expect(mocks.createSearch.mock.calls[0]?.[0]).toMatchObject({ query: "phong tro" });
    expect(result.current.query).toBe("phong tro");
    expect(result.current.list.map(({ room: item }) => item.price)).toEqual([3_000_000, 2_000_000]);
  });

  it("opens a saved search by its id instead of creating a new one", async () => {
    mocks.readSearch.mockResolvedValue(response({ prices: [1_000_000] }));
    const { result } = open(`searchId=${SEARCH_ID}&q=cu`);
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(mocks.readSearch).toHaveBeenCalledWith(SEARCH_ID, expect.any(AbortSignal));
    expect(mocks.createSearch).not.toHaveBeenCalled();
  });

  it("writes the search id and sentence into the page address and remembers the search", async () => {
    await openReady("q=phong+tro");
    await waitFor(() => expect(mocks.setParams).toHaveBeenCalled());
    const [next, options] = mocks.setParams.mock.calls[0] ?? [];
    expect(next?.get("searchId")).toBe(SEARCH_ID);
    expect(next?.get("q")).toBe("phong tro");
    expect(options).toEqual({ replace: true });
    expect(lastSearchStore.getSnapshot()).toBe(SEARCH_ID);
  });

  it("sorts by lowest price when asked", async () => {
    const { result } = await openReady(
      "q=a",
      response({ prices: [3_000_000, 1_000_000, 2_000_000] }),
    );
    act(() => result.current.setSort("price"));
    expect(result.current.list.map(({ room: item }) => item.price)).toEqual([
      1_000_000, 2_000_000, 3_000_000,
    ]);
  });

  it("reports the analysis as done when the search was analyzed", async () => {
    const { result } = await openReady("q=a", response({ analyzed: true }));
    expect(result.current.analysisStatus).toBe("done");
  });

  it("starts a new search with the typed sentence on submit", async () => {
    const { result } = await openReady("q=a");
    act(() => result.current.setQuery("  gan bach khoa  "));
    act(() => result.current.submit());
    await waitFor(() => expect(mocks.createSearch).toHaveBeenCalledTimes(2));
    expect(mocks.createSearch.mock.calls[1]?.[0]).toMatchObject({ query: "gan bach khoa" });
  });

  it("selects a room for comparison", async () => {
    const { result } = await openReady("q=a", response({ prices: [1, 2] }));
    act(() => result.current.toggleCompare(ID_A));
    expect(compareStore.getSnapshot()).toEqual([ID_A]);
  });

  it("opens the preferences sheet when the address ends with #prefs", () => {
    mocks.createSearch.mockResolvedValue(response());
    const { result } = open("q=a", "#prefs");
    expect(result.current.sheetOpen).toBe(true);
  });
});

describe("useSearchPage boundaries", () => {
  it("searches without any condition when the sentence is empty", async () => {
    await openReady("");
    expect(mocks.createSearch.mock.calls[0]?.[0]).toMatchObject({ budget: BROWSE_BUDGET });
    expect(mocks.createSearch.mock.calls[0]?.[0]).not.toHaveProperty("query");
  });

  it("treats a sentence of only spaces as empty", async () => {
    await openReady("q=%20%20");
    expect(mocks.createSearch.mock.calls[0]?.[0]).toMatchObject({ budget: BROWSE_BUDGET });
  });

  it("keeps the sheet closed for any hash other than #prefs", () => {
    mocks.createSearch.mockResolvedValue(response());
    expect(open("q=a", "#other").result.current.sheetOpen).toBe(false);
  });

  it("refuses to compare suggested rooms when there are none", async () => {
    const { result } = await openReady("q=a", response({ prices: [] }));
    expect(result.current.compareTopRooms()).toBe(false);
  });

  it("refuses to compare suggested rooms when there is only one", async () => {
    const { result } = await openReady("q=a", response({ prices: [1] }));
    let done = true;
    act(() => {
      done = result.current.compareTopRooms();
    });
    expect(done).toBe(false);
    expect(compareStore.getSnapshot()).toEqual([]);
  });

  it("compares exactly two suggested rooms, replacing the earlier selection", async () => {
    compareStore.set([ID_E]);
    const { result } = await openReady("q=a", response({ prices: [1, 2], evaluated: true }));
    let done = false;
    act(() => {
      done = result.current.compareTopRooms();
    });
    expect(done).toBe(true);
    expect(compareStore.getSnapshot()).toEqual([ID_A, ID_B]);
  });

  it("suggests at most three rooms when four are found", async () => {
    const { result } = await openReady("q=a", response({ prices: [1, 2, 3, 4] }));
    // evaluation is null for these rooms, so none can be suggested yet
    expect(result.current.topRooms).toEqual([]);
    expect(result.current.list).toHaveLength(4);
  });

  it("adds the fourth room but shows the limit dialog for the fifth", async () => {
    compareStore.set([ID_A, ID_B, ID_C]);
    const { result } = await openReady("q=a", response({ prices: [1, 2, 3, 4, 5] }));
    act(() => result.current.toggleCompare(ID_D));
    expect(compareStore.getSnapshot()).toHaveLength(4);
    expect(result.current.dialog).toBeNull();
    act(() => result.current.toggleCompare(ID_E));
    expect(compareStore.getSnapshot()).toHaveLength(4);
    expect(result.current.dialog).toBe("max");
  });

  it("removes a room from the comparison when it is toggled again", async () => {
    compareStore.set([ID_A]);
    const { result } = await openReady("q=a", response({ prices: [1] }));
    act(() => result.current.toggleCompare(ID_A));
    expect(compareStore.getSnapshot()).toEqual([]);
  });
});

describe("useSearchPage errors", () => {
  it("shows the error state and the default message when the search fails", async () => {
    mocks.createSearch.mockRejectedValue(new Error("network down"));
    const { result } = open("q=a");
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.errorMessage).toBe("Chưa tải được danh sách phòng. Thử lại nhé.");
    expect(result.current.snapshot).toBeNull();
  });

  it("tells the user the search no longer exists on HTTP 404", async () => {
    mocks.readSearch.mockRejectedValue(new ApiError(404));
    const { result } = open(`searchId=${SEARCH_ID}&q=cu`);
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.errorMessage).toBe("Lượt tìm hoặc phòng này không còn tồn tại.");
  });

  it("runs a new search on retry after a 404, instead of reading the lost one again", async () => {
    mocks.readSearch.mockRejectedValue(new ApiError(404));
    mocks.createSearch.mockResolvedValue(response());
    const { result } = open(`searchId=${SEARCH_ID}&q=cu`);
    await waitFor(() => expect(result.current.status).toBe("error"));
    act(() => result.current.retry());
    await waitFor(() => expect(mocks.createSearch).toHaveBeenCalledTimes(1));
    expect(mocks.createSearch.mock.calls[0]?.[0]).toMatchObject({ query: "cu" });
  });

  it("explains an unreadable sentence with the dedicated message", async () => {
    mocks.createSearch.mockRejectedValue(new ApiError(400, "QUERY_NOT_UNDERSTOOD"));
    const { result } = open("q=asdf");
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.errorMessage).toContain("Chưa hiểu yêu cầu tìm phòng");
  });

  it("keeps the earlier results and notifies when changing a destination fails", async () => {
    const first = response({
      prices: [1],
      destinations: [
        { name: "Bách Khoa", address: "268 Lý Thường Kiệt", lat: 10.77, lng: 106.66, priority: 1 },
      ],
    });
    const { result } = await openReady("q=a", first);
    mocks.changeDestinations.mockRejectedValue(new Error("boom"));
    act(() => result.current.changeDestination({ kind: "remove", name: "Bách Khoa" }));
    await waitFor(() =>
      expect(mocks.notify).toHaveBeenCalledWith("Chưa cập nhật được điểm đến. Thử lại nhé."),
    );
    expect(result.current.snapshot).toBe(first);
    expect(result.current.status).not.toBe("error");
  });

  it("warns when the destination named in the address cannot be found", async () => {
    mocks.suggestPlaces.mockResolvedValue([]);
    mocks.createSearch.mockResolvedValue(response());
    open("q=a&destination=Nowhere");
    await waitFor(() => expect(mocks.notify).toHaveBeenCalled());
    expect(mocks.notify.mock.calls[0]?.[0]).toContain("Chưa tìm thấy điểm đến “Nowhere”");
  });

  it("drops rooms from the comparison that are not in the new results and says so", async () => {
    compareStore.set([ID_A, ID_E]);
    await openReady("q=a", response({ prices: [1, 2] }));
    await waitFor(() => expect(mocks.notify).toHaveBeenCalled());
    expect(compareStore.getSnapshot()).toEqual([ID_A]);
    expect(mocks.notify.mock.calls[0]?.[0]).toContain("Đã bỏ 1 phòng khỏi so sánh");
  });
});
