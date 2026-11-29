import { describe, expect, it } from "vitest";
import { addRecentPlace, addRecentSearch, HISTORY_LIMIT } from "./history";

const place = (n: string) => ({ n, a: "địa chỉ", lat: 10.77, lng: 106.66 });

describe("recent searches", () => {
  it("puts the newest first and keeps 10", () => {
    let list: readonly string[] = [];
    for (let i = 1; i <= 12; i++) list = addRecentSearch(list, `câu ${i}`);
    expect(list).toHaveLength(HISTORY_LIMIT);
    expect(list[0]).toBe("câu 12");
    expect(list).not.toContain("câu 2");
  });

  it("moves a repeated sentence to the top, ignoring case and spacing", () => {
    const list = addRecentSearch(["b", "Phòng  gần UIT", "c"], " phòng gần uit ");
    expect(list).toEqual(["phòng gần uit", "b", "c"]);
  });

  it("keeps different diacritics apart and skips an empty search", () => {
    expect(addRecentSearch(["phòng"], "phong")).toEqual(["phong", "phòng"]);
    expect(addRecentSearch(["a"], "   ")).toEqual(["a"]);
  });
});

describe("recent places", () => {
  it("keeps one entry per name, newest first, at most 10", () => {
    let list = [place("Landmark 81")];
    for (let i = 1; i <= 12; i++) list = addRecentPlace(list, place(`Nơi ${i}`));
    list = addRecentPlace(list, { ...place("nơi 5"), a: "mới" });
    expect(list).toHaveLength(HISTORY_LIMIT);
    expect(list[0]).toMatchObject({ n: "nơi 5", a: "mới" });
    expect(list.filter((item) => item.n.toLowerCase() === "nơi 5")).toHaveLength(1);
  });

  it("stores only the place, not a priority of a destination", () => {
    const [saved] = addRecentPlace([], { ...place("A"), priority: 3 } as ReturnType<typeof place>);
    expect(Object.keys(saved ?? {})).toEqual(["n", "a", "lat", "lng"]);
  });
});
