// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEARCH_PLACES } from "@/data/places";
import { ToastContext } from "@/hooks/useToast";
import type { DestinationChange, TripDestination } from "@/lib/destinations";
import { placeHistoryStore } from "@/services/browserStores";
import type * as SearchApi from "@/services/searchApi";
import type { DestinationCommute } from "@/services/searchApi";
import type { Commute, Place } from "@/types/room";
import { CommuteSection } from "./CommuteSection";

type Props = ComponentProps<typeof CommuteSection>;
type SuggestPlaces = typeof SearchApi.suggestPlaces;

const { suggestPlaces } = vi.hoisted(() => ({ suggestPlaces: vi.fn<SuggestPlaces>() }));

// The place lookup is the only network call that can be reached from this section.
vi.mock("@/services/searchApi", async (importOriginal: () => Promise<unknown>) => ({
  ...((await importOriginal()) as typeof SearchApi),
  suggestPlaces,
}));

const EMPTY_TITLE = "Chưa đặt điểm đến";
const NO_METRO = "Chưa có phương án Metro cho chặng này";
const ESTIMATED = "ước tính";
const FULL_MESSAGE = "Tối đa 3 điểm đến. Hãy xóa một điểm trước khi thêm điểm mới.";
const FIRST_CHIP = "Đặt nơi đi học/đi làm";
const NEXT_CHIP = "Thêm điểm đến";

const COMMUTE: Commute = {
  km: 3.3,
  moto: { min: 11, km: 4.5, estimated: false },
  walk: { min: 56, estimated: false },
  bus: { min: 26, route: "93" },
  metro: { min: 24, station: "Thủ Đức" },
};

const dest = (name: string): TripDestination => ({
  n: name,
  a: `Địa chỉ ${name}`,
  lat: 10.8,
  lng: 106.7,
  priority: 1,
});

const trip = (name: string, over: Partial<Commute> = {}): DestinationCommute => ({
  destination: dest(name),
  commute: { ...COMMUTE, ...over },
});

const onChange = vi.fn<(change: DestinationChange) => void>();
const notify = vi.fn<(message: string) => void>();

function show(over: Partial<Props> = {}) {
  return render(
    <ToastContext.Provider value={{ notify }}>
      <CommuteSection destinations={[]} commutes={[]} busy={false} onChange={onChange} {...over} />
    </ToastContext.Provider>,
  );
}

/** Shows the section with one destination, "Trường A". */
const showTrip = (over: Partial<Commute> = {}) =>
  show({ destinations: [dest("Trường A")], commutes: [trip("Trường A", over)] });

const block = (name: string) => screen.getByRole("region", { name: `Di chuyển đến ${name}` });
/** The text of one travel mode: its time, its label and, if any, the estimate note. */
const cell = (label: string | RegExp) => screen.getByText(label).parentElement?.textContent;

function searchFor(text: string) {
  fireEvent.click(screen.getByText(FIRST_CHIP));
  fireEvent.click(screen.getByText("Tìm địa điểm khác"));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(screen.getByText("Xác nhận"));
}

beforeEach(() => {
  onChange.mockReset();
  notify.mockReset();
  suggestPlaces.mockReset();
  suggestPlaces.mockResolvedValue([]);
  placeHistoryStore.set([]);
});

afterEach(() => {
  cleanup();
  placeHistoryStore.set([]);
});

describe("CommuteSection - normal", () => {
  it("shows the destination and its straight-line distance", () => {
    showTrip();
    expect(within(block("Trường A")).getByText("Đến Trường A")).toBeTruthy();
    expect(within(block("Trường A")).getByText("Đường chim bay 3,3 km")).toBeTruthy();
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull();
  });

  it("shows routed motorbike and walking times without an estimate note", () => {
    showTrip();
    expect(cell("Xe máy · 4,5 km")).toBe("11 phútXe máy · 4,5 km");
    expect(cell("Đi bộ")).toBe("56 phútĐi bộ");
  });

  it("marks only the motorbike time when only that one is estimated", () => {
    showTrip({ moto: { min: 11, km: 4.5, estimated: true } });
    expect(cell("Xe máy · 4,5 km")).toContain(ESTIMATED);
    expect(cell("Đi bộ")).not.toContain(ESTIMATED);
  });

  it("marks only the walking time when only that one is estimated", () => {
    showTrip({ walk: { min: 56, estimated: true } });
    expect(cell("Đi bộ")).toContain(ESTIMATED);
    expect(cell("Xe máy · 4,5 km")).not.toContain(ESTIMATED);
  });

  it("always marks bus and metro times as estimates", () => {
    showTrip();
    expect(cell("Xe buýt · tuyến 93")).toBe(`26 phútXe buýt · tuyến 93${ESTIMATED}`);
    expect(cell("Metro · lên ở ga Thủ Đức")).toBe(`24 phútMetro · lên ở ga Thủ Đức${ESTIMATED}`);
  });

  it("says there is no metro option, without a time or an estimate note", () => {
    showTrip({ metro: null });
    expect(cell(NO_METRO)).toBe(`Metro${NO_METRO}`);
  });

  it("keeps the times of each destination in its own block", () => {
    show({
      destinations: [dest("Trường A"), dest("Trường B")],
      commutes: [trip("Trường A"), trip("Trường B", { bus: { min: 41, route: "08" } })],
    });
    expect(within(block("Trường A")).getByText("Xe buýt · tuyến 93")).toBeTruthy();
    expect(within(block("Trường B")).getByText("Xe buýt · tuyến 08")).toBeTruthy();
    expect(within(block("Trường B")).queryByText("Xe buýt · tuyến 93")).toBeNull();
  });

  it("reports the quick choice the user adds", () => {
    show();
    const place = SEARCH_PLACES[0] as Place;
    fireEvent.click(screen.getByText(FIRST_CHIP));
    fireEvent.click(screen.getByText(place.n));
    expect(onChange.mock.calls).toEqual([[{ kind: "add", place }]]);
  });

  it("reports the destination the user removes", () => {
    showTrip();
    fireEvent.click(screen.getByRole("button", { name: "Bỏ điểm đến Trường A" }));
    expect(onChange.mock.calls).toEqual([[{ kind: "remove", name: "Trường A" }]]);
  });

  it("reports the new priority of a destination", () => {
    showTrip();
    fireEvent.change(screen.getByRole("combobox", { name: "Mức ưu tiên của Trường A" }), {
      target: { value: "3" },
    });
    expect(onChange.mock.calls).toEqual([[{ kind: "priority", name: "Trường A", priority: 3 }]]);
  });
});

describe("CommuteSection - boundary", () => {
  it("invites the user to set a destination when there is none", () => {
    show();
    expect(screen.getByText(EMPTY_TITLE)).toBeTruthy();
    expect(screen.getByText("Chọn nơi đi học, đi làm để xem thời gian di chuyển.")).toBeTruthy();
    expect(screen.queryAllByRole("region")).toHaveLength(0);
  });

  it.each([1, 2, 3])("shows one block in order for each of %i destinations", (count: number) => {
    const names = ["Trường A", "Trường B", "Trường C"].slice(0, count);
    show({
      destinations: names.map((name: string) => dest(name)),
      commutes: names.map((name: string) => trip(name)),
    });
    const labels = screen
      .getAllByRole("region")
      .map((region: HTMLElement) => region.getAttribute("aria-label"));
    expect(labels).toEqual(names.map((name: string) => `Di chuyển đến ${name}`));
    expect(screen.getByText(`${count}/3 điểm đến`)).toBeTruthy();
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull();
  });

  it("still opens the menu with two destinations, one below the limit", () => {
    show({ destinations: [dest("Trường A"), dest("Trường B")] });
    fireEvent.click(screen.getByText(NEXT_CHIP));
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(notify).not.toHaveBeenCalled();
  });

  it("refuses a fourth destination and explains the limit", () => {
    show({ destinations: [dest("Trường A"), dest("Trường B"), dest("Trường C")] });
    fireEvent.click(screen.getByText(NEXT_CHIP));
    expect(notify.mock.calls).toEqual([[FULL_MESSAGE]]);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each<[number, string]>([
    [0, "0 km"],
    [0.04, "0 km"],
    [0.05, "0,1 km"],
    [0.94, "0,9 km"],
    [0.96, "1 km"],
    [1, "1 km"],
  ])("shows a distance of %d km as %s", (km: number, expected: string) => {
    showTrip({ km, moto: { min: 3, km, estimated: false } });
    expect(screen.getByText(`Đường chim bay ${expected}`)).toBeTruthy();
    expect(screen.getByText(`Xe máy · ${expected}`)).toBeTruthy();
  });

  // API contract: motorbike and walking times are never below 3 minutes.
  it.each([3, 4])("shows times of %i minutes, at and just above the minimum", (min: number) => {
    showTrip({ moto: { min, km: 0.1, estimated: false }, walk: { min, estimated: false } });
    expect(cell("Xe máy · 0,1 km")).toBe(`${min} phútXe máy · 0,1 km`);
    expect(cell("Đi bộ")).toBe(`${min} phútĐi bộ`);
  });

  it("treats a metro time of zero as a real option", () => {
    showTrip({ metro: { min: 0, station: "Bến Thành" } });
    expect(cell("Metro · lên ở ga Bến Thành")).toContain("0 phút");
    expect(screen.queryByText(NO_METRO)).toBeNull();
  });
});

describe("CommuteSection - errors", () => {
  it("blocks every change while a change is being saved", () => {
    show({ destinations: [dest("Trường A")], commutes: [trip("Trường A")], busy: true });
    const remove = screen.getByRole<HTMLButtonElement>("button", { name: "Bỏ điểm đến Trường A" });
    expect(remove.disabled).toBe(true);
    expect(screen.getByRole<HTMLSelectElement>("combobox").disabled).toBe(true);
    fireEvent.click(remove);
    fireEvent.click(screen.getByText(NEXT_CHIP));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("keeps the known travel times on screen while a change is being saved", () => {
    show({ destinations: [dest("Trường A")], commutes: [trip("Trường A")], busy: true });
    expect(within(block("Trường A")).getByText("11 phút")).toBeTruthy();
  });

  it("shows an error and adds nothing when the place lookup fails", async () => {
    suggestPlaces.mockRejectedValue(new Error("network down"));
    show();
    searchFor("Trường X");
    expect(await screen.findByText("Chưa tải được địa điểm. Vui lòng thử lại.")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("says so and adds nothing when no place matches", async () => {
    show();
    searchFor("Không có nơi này");
    expect(await screen.findByText("Chưa tìm thấy địa điểm. Thử nhập tên khác.")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("asks for a name and looks nothing up when the search is blank", () => {
    show();
    searchFor("   ");
    expect(screen.getByText("Nhập tên địa điểm hoặc địa chỉ.")).toBeTruthy();
    expect(suggestPlaces).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("refuses a searched place that is already a destination", async () => {
    const { n, a, lat, lng } = dest("Trường A");
    suggestPlaces.mockResolvedValue([{ n, a, lat, lng }]);
    showTrip();
    fireEvent.click(screen.getByText(NEXT_CHIP));
    fireEvent.click(screen.getByText("Tìm địa điểm khác"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Trường A" } });
    fireEvent.click(screen.getByText("Xác nhận"));
    await waitFor(() =>
      expect(notify.mock.calls).toEqual([["Địa điểm này đã có trong danh sách."]]),
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows markup in a destination name as plain text", () => {
    const name = "<img src=x> Trường";
    const { container } = show({ destinations: [dest(name)], commutes: [trip(name)] });
    expect(within(block(name)).getByText(`Đến ${name}`)).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });
});
