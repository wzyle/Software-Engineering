// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchFiltersApi } from "@/features/search/hooks/useSearchFilters";
import type { SearchFilters } from "@/types/search";
import { FilterSet } from "./FilterSet";

// PrefsBlock talks to app state; only its props are checked here.
vi.mock("./PrefsBlock", () => ({
  PrefsBlock: (p: { hasDestination: boolean; onAnalyze: () => void }) => (
    <button data-testid="prefs" data-dest={String(p.hasDestination)} onClick={p.onAnalyze}>
      prefs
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

function makeApi(patch: Partial<SearchFilters> = {}) {
  const fns = {
    setPrice: vi.fn<(price: number | null) => void>(),
    clearMinPrice: vi.fn<() => void>(),
    clearRoomType: vi.fn<() => void>(),
    setArea: vi.fn<(area: number | null) => void>(),
    toggleDistrict: vi.fn<(district: string) => void>(),
    toggleAmenity: vi.fn<(amenity: string) => void>(),
    clear: vi.fn<() => void>(),
  };
  const api: SearchFiltersApi = { filters: { ...EMPTY, ...patch }, ...fns };
  return { api, fns };
}

function show(patch: Partial<SearchFilters> = {}, hasDestination = true) {
  const { api, fns } = makeApi(patch);
  const onAnalyze = vi.fn<() => void>();
  render(<FilterSet api={api} hasDestination={hasDestination} onAnalyze={onAnalyze} />);
  return { fns, onAnalyze };
}

/** Main chip button whose visible text ends with the label (selected chips add an icon). */
function chip(label: string): HTMLElement | undefined {
  return screen
    .queryAllByRole("button")
    .find((b: HTMLElement) => !b.hasAttribute("aria-label") && b.textContent?.endsWith(label));
}

afterEach(cleanup);

describe("FilterSet - normal", () => {
  it("shows the four always-on group titles", () => {
    show();
    for (const t of ["Giá", "Khu vực", "Diện tích", "Tiện nghi"]) {
      expect(screen.getByRole("heading", { name: t })).toBeTruthy();
    }
  });

  it("hides the room-type group when no room type is chosen", () => {
    show();
    expect(screen.queryByRole("heading", { name: "Loại phòng" })).toBeNull();
  });

  it("passes hasDestination and onAnalyze through to the priority block", () => {
    const { onAnalyze } = show({}, false);
    const prefs = screen.getByTestId("prefs");
    expect(prefs.getAttribute("data-dest")).toBe("false");
    fireEvent.click(prefs);
    expect(onAnalyze).toHaveBeenCalledTimes(1);
  });

  it("selects a price preset when clicked", () => {
    const { fns } = show();
    fireEvent.click(chip("Dưới 4 triệu") as HTMLElement);
    expect(fns.setPrice).toHaveBeenCalledWith(4);
  });

  it("deselects the active price preset by sending null", () => {
    const { fns } = show({ price: 4 });
    fireEvent.click(chip("Dưới 4 triệu") as HTMLElement);
    expect(fns.setPrice).toHaveBeenCalledWith(null);
  });

  it("marks only the active price preset as pressed", () => {
    show({ price: 4 });
    expect(chip("Dưới 4 triệu")?.getAttribute("aria-pressed")).toBe("true");
    expect(chip("Dưới 3 triệu")?.getAttribute("aria-pressed")).toBe("false");
  });

  it("toggles a district and an amenity", () => {
    const { fns } = show({ districts: ["Quận 1"] });
    fireEvent.click(chip("Quận 3") as HTMLElement);
    fireEvent.click(chip("Máy lạnh") as HTMLElement);
    expect(fns.toggleDistrict).toHaveBeenCalledWith("Quận 3");
    expect(fns.toggleAmenity).toHaveBeenCalledWith("Máy lạnh");
    expect(chip("Quận 1")?.parentElement?.className).not.toBe(
      chip("Quận 3")?.parentElement?.className,
    );
  });

  it("selects and deselects an area preset", () => {
    const { fns } = show({ area: 25 });
    fireEvent.click(chip("Từ 30 m²") as HTMLElement);
    fireEvent.click(chip("Từ 25 m²") as HTMLElement);
    expect(fns.setArea).toHaveBeenNthCalledWith(1, 30);
    expect(fns.setArea).toHaveBeenNthCalledWith(2, null);
  });

  it("shows the room type as a removable chip with its Vietnamese label", () => {
    const { fns } = show({ roomType: "CAN_HO" });
    expect(screen.getByRole("heading", { name: "Loại phòng" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bỏ Căn hộ" }));
    expect(fns.clearRoomType).toHaveBeenCalledTimes(1);
  });

  it("shows a removable minimum-price chip using a decimal comma", () => {
    const { fns } = show({ minPrice: 2.5 });
    fireEvent.click(screen.getByRole("button", { name: "Bỏ Từ 2,5 triệu" }));
    expect(fns.clearMinPrice).toHaveBeenCalledTimes(1);
  });
});

describe("FilterSet - boundary", () => {
  it("shows no custom price chip when price is null", () => {
    show();
    expect(screen.queryByText(/^Đến /)).toBeNull();
  });

  it("shows no custom price chip when price equals a preset (3 and 5, the two ends)", () => {
    show({ price: 3 });
    expect(screen.queryByText(/^Đến /)).toBeNull();
    cleanup();
    show({ price: 5 });
    expect(screen.queryByText(/^Đến /)).toBeNull();
  });

  it("shows a custom price chip just below the lowest preset and just above the highest", () => {
    show({ price: 2.9 });
    expect(screen.getByRole("button", { name: "Bỏ Đến 2,9 triệu" })).toBeTruthy();
    cleanup();
    show({ price: 5.1 });
    expect(screen.getByRole("button", { name: "Bỏ Đến 5,1 triệu" })).toBeTruthy();
  });

  it("shows a custom price chip for a price of zero and clears it with null", () => {
    const { fns } = show({ price: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Bỏ Đến 0 triệu" }));
    expect(fns.setPrice).toHaveBeenCalledWith(null);
  });

  it("shows a minimum-price chip for zero but none for null", () => {
    show({ minPrice: 0 });
    expect(screen.getByRole("button", { name: "Bỏ Từ 0 triệu" })).toBeTruthy();
    cleanup();
    show({ minPrice: null });
    expect(screen.queryByText(/^Từ .* triệu$/)).toBeNull();
  });

  it("writes whole-number bounds without a decimal comma", () => {
    show({ minPrice: 10 });
    expect(screen.getByRole("button", { name: "Bỏ Từ 10 triệu" })).toBeTruthy();
  });

  it("shows no custom area chip at the smallest and largest preset (20, 30)", () => {
    show({ area: 20 });
    expect(screen.queryByRole("button", { name: /^Bỏ Từ \d+ m²$/ })).toBeNull();
    cleanup();
    show({ area: 30 });
    expect(screen.queryByRole("button", { name: /^Bỏ Từ \d+ m²$/ })).toBeNull();
  });

  it("shows a custom area chip at 19 and 31, and for 0", () => {
    for (const area of [19, 31, 0]) {
      show({ area });
      expect(screen.getByRole("button", { name: `Bỏ Từ ${area} m²` })).toBeTruthy();
      cleanup();
    }
  });

  it("lists the seven preset districts and no extras when none are selected", () => {
    show();
    const group = screen.getByRole("heading", { name: "Khu vực" }).parentElement as HTMLElement;
    expect(group.querySelectorAll("button")).toHaveLength(7);
  });

  it("appends a selected district that is not a preset, once", () => {
    show({ districts: ["Quận 7"] });
    // The selected chip's icon contributes text, so match on the label suffix.
    expect(
      screen.getAllByRole("button").filter((b: HTMLElement) => b.textContent?.endsWith("Quận 7")),
    ).toHaveLength(1);
  });

  it("does not duplicate a selected district that is a preset", () => {
    show({ districts: ["Quận 1"] });
    const group = screen.getByRole("heading", { name: "Khu vực" }).parentElement as HTMLElement;
    expect(group.querySelectorAll("button")).toHaveLength(7);
  });

  it("shows an empty selection of amenities as all unpressed", () => {
    show();
    const group = screen.getByRole("heading", { name: "Tiện nghi" }).parentElement as HTMLElement;
    const buttons = Array.from(group.querySelectorAll("button"));
    expect(buttons.length).toBeGreaterThan(0);
    expect(
      buttons.every((b: HTMLButtonElement) => b.getAttribute("aria-pressed") === "false"),
    ).toBe(true);
  });
});

describe("FilterSet - errors", () => {
  it("falls back to the raw code for an unknown room type", () => {
    show({ roomType: "BIET_THU" });
    expect(screen.getByRole("button", { name: "Bỏ BIET_THU" })).toBeTruthy();
  });

  it("still renders the room-type group for an empty-string room type", () => {
    show({ roomType: "" });
    expect(screen.getByRole("heading", { name: "Loại phòng" })).toBeTruthy();
  });

  it("does not crash and shows no selection for unknown amenities and districts", () => {
    show({ amenities: ["Hồ bơi"], districts: [] });
    expect(screen.queryByText("Hồ bơi")).toBeNull();
  });

  it("lets a failing handler's error surface instead of swallowing it", () => {
    const { api } = makeApi();
    api.setPrice = vi.fn<(price: number | null) => void>(() => {
      throw new Error("boom");
    });
    const onAnalyze = vi.fn<() => void>();
    render(<FilterSet api={api} hasDestination onAnalyze={onAnalyze} />);
    const target = chip("Dưới 3 triệu") as HTMLElement;
    // React reports errors thrown in handlers to window; silence the jsdom noise.
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onError = (e: ErrorEvent): void => e.preventDefault();
    window.addEventListener("error", onError);
    fireEvent.click(target);
    window.removeEventListener("error", onError);
    spy.mockRestore();
    expect(api.setPrice).toHaveBeenCalledWith(3);
  });
});
