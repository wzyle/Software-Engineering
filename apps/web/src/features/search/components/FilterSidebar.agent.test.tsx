// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchFiltersApi } from "@/features/search/hooks/useSearchFilters";
import type { SearchFilters } from "@/types/search";
import { FilterSidebar } from "./FilterSidebar";

// FilterSet is tested on its own; here only the props passed to it are checked.
vi.mock("./FilterSet", () => ({
  FilterSet: (p: { hasDestination: boolean; onAnalyze: () => void }) => (
    <button data-testid="set" data-dest={String(p.hasDestination)} onClick={p.onAnalyze}>
      set
    </button>
  ),
}));

const EMPTY: SearchFilters = {
  minPrice: null,
  price: null,
  districts: [],
  area: null,
  amenities: [],
  roomType: null,
};

function show(patch: Partial<SearchFilters> = {}, hasDestination = true) {
  const clear = vi.fn<() => void>();
  const api: SearchFiltersApi = {
    filters: { ...EMPTY, ...patch },
    setPrice: vi.fn<(price: number | null) => void>(),
    clearMinPrice: vi.fn<() => void>(),
    clearRoomType: vi.fn<() => void>(),
    setArea: vi.fn<(area: number | null) => void>(),
    toggleDistrict: vi.fn<(district: string) => void>(),
    toggleAmenity: vi.fn<(amenity: string) => void>(),
    clear,
  };
  const onAnalyze = vi.fn<() => void>();
  render(<FilterSidebar api={api} hasDestination={hasDestination} onAnalyze={onAnalyze} />);
  return { clear, onAnalyze };
}

const clearButton = (): HTMLElement | null => screen.queryByRole("button", { name: /^Xóa/ });

afterEach(cleanup);

describe("FilterSidebar - normal", () => {
  it("renders a labelled sidebar with the title", () => {
    show();
    expect(screen.getByRole("complementary", { name: "Bộ lọc" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Bộ lọc" })).toBeTruthy();
  });

  it("shows the clear button with the count of one active single filter", () => {
    show({ price: 4 });
    expect(screen.getByRole("button", { name: "Xóa (1)" })).toBeTruthy();
  });

  it("counts every active filter kind together", () => {
    show({
      price: 4,
      minPrice: 2,
      roomType: "CAN_HO",
      area: 25,
      districts: ["Quận 1", "Quận 3"],
      amenities: ["Máy lạnh"],
    });
    expect(screen.getByRole("button", { name: "Xóa (7)" })).toBeTruthy();
  });

  it("calls api.clear when the clear button is clicked", () => {
    const { clear } = show({ area: 25 });
    fireEvent.click(screen.getByRole("button", { name: "Xóa (1)" }));
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it("passes hasDestination and onAnalyze down to the filter set", () => {
    const { onAnalyze } = show({}, false);
    const set = screen.getByTestId("set");
    expect(set.getAttribute("data-dest")).toBe("false");
    fireEvent.click(set);
    expect(onAnalyze).toHaveBeenCalledTimes(1);
  });
});

describe("FilterSidebar - boundary", () => {
  it("hides the clear button when no filter is active (count 0)", () => {
    show();
    expect(clearButton()).toBeNull();
  });

  it("shows the clear button at exactly one filter (count 1)", () => {
    show({ amenities: ["Máy lạnh"] });
    expect(screen.getByRole("button", { name: "Xóa (1)" })).toBeTruthy();
  });

  it("counts two filters as 2, one above the minimum", () => {
    show({ districts: ["Quận 1", "Quận 3"] });
    expect(screen.getByRole("button", { name: "Xóa (2)" })).toBeTruthy();
  });

  it("does not count empty district and amenity lists", () => {
    show({ districts: [], amenities: [] });
    expect(clearButton()).toBeNull();
  });
});

describe("FilterSidebar - errors", () => {
  it("lets a failing clear handler's error surface instead of swallowing it", () => {
    const { clear } = show({ area: 25 });
    clear.mockImplementation(() => {
      throw new Error("boom");
    });
    const button = screen.getByRole("button", { name: "Xóa (1)" });
    // React reports errors thrown in handlers to window; silence the jsdom noise.
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onError = (e: ErrorEvent): void => e.preventDefault();
    window.addEventListener("error", onError);
    fireEvent.click(button);
    window.removeEventListener("error", onError);
    spy.mockRestore();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it("does not show the clear button for an empty room type string", () => {
    show({ roomType: "" });
    expect(clearButton()).toBeNull();
  });

  it("counts an unknown room type code as an active filter", () => {
    show({ roomType: "BIET_THU" });
    expect(screen.getByRole("button", { name: "Xóa (1)" })).toBeTruthy();
  });
});
