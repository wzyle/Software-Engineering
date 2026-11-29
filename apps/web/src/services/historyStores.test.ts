// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Importing the module again is what a page reload does: only localStorage survives. */
async function loadPage() {
  vi.resetModules();
  return import("./browserStores");
}

const DAM_SEN = { n: "Công viên Đầm Sen", a: "Quận 11", lat: 10.768, lng: 106.639 };

describe("history in the browser", () => {
  beforeEach(() => localStorage.clear());

  it("survives a reload", async () => {
    const first = await loadPage();
    first.rememberSearch("phòng gần UIT");
    first.rememberPlace(DAM_SEN);

    const second = await loadPage();
    expect(second.searchHistoryStore.getSnapshot()).toEqual(["phòng gần UIT"]);
    expect(second.placeHistoryStore.getSnapshot()).toEqual([DAM_SEN]);
  });

  it("can be cleared, also after a reload", async () => {
    const first = await loadPage();
    first.rememberSearch("a");
    first.rememberPlace(DAM_SEN);
    first.clearHistory();

    const second = await loadPage();
    expect(second.searchHistoryStore.getSnapshot()).toEqual([]);
    expect(second.placeHistoryStore.getSnapshot()).toEqual([]);
  });

  it("ignores entries of the wrong shape and keeps at most 10", async () => {
    localStorage.setItem(
      "homie-search-history",
      JSON.stringify([1, "", "ok", ...Array.from({ length: 15 }, (_, i) => `c${i}`)]),
    );
    localStorage.setItem("homie-place-history", JSON.stringify([{ n: "thiếu tọa độ" }, DAM_SEN]));
    const page = await loadPage();
    expect(page.searchHistoryStore.getSnapshot()).toHaveLength(10);
    expect(page.searchHistoryStore.getSnapshot()[0]).toBe("ok");
    expect(page.placeHistoryStore.getSnapshot()).toEqual([DAM_SEN]);
  });

  it("starts empty when the stored text is broken", async () => {
    localStorage.setItem("homie-search-history", "{not json");
    expect((await loadPage()).searchHistoryStore.getSnapshot()).toEqual([]);
  });
});
