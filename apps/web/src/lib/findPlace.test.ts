import { describe, expect, it, vi } from "vitest";
import { findPlace, type PlaceSearch } from "./findPlace";

const place = (n: string) => ({ n, a: "", lat: 10.77, lng: 106.66 });

const searching = (catalogue: string[], withMap: string[] = catalogue) =>
  vi.fn<PlaceSearch>(async (_query, _signal, external) =>
    (external ? withMap : catalogue).map(place),
  );

describe("looking up a submitted destination", () => {
  it("does not search the map when the catalogue settles the name", async () => {
    const search = searching(["Landmark 81 (Bình Thạnh)"]);
    expect((await findPlace("Landmark 81", search)).place?.n).toBe("Landmark 81 (Bình Thạnh)");
    expect(search.mock.calls.map((call) => call[2])).toEqual([false]);
  });

  it("searches the map when the catalogue has nothing", async () => {
    const search = searching([], ["Công viên Đầm Sen"]);
    expect((await findPlace("Đầm Sen", search)).place?.n).toBe("Công viên Đầm Sen");
    expect(search.mock.calls.map((call) => call[2])).toEqual([false, true]);
  });

  it("leaves the choice to the user when several places match", async () => {
    const search = searching([], ["Chợ Thủ Đức A", "Chợ Thủ Đức B"]);
    const found = await findPlace("chợ Thủ Đức", search);
    expect(found.place).toBeNull();
    expect(found.suggestions).toHaveLength(2);
  });

  it("finds nothing outside the city", async () => {
    expect(await findPlace("Hồ Gươm", searching([]))).toEqual({ place: null, suggestions: [] });
  });
});
