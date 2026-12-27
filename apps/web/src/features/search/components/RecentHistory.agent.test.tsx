// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePlaceHistory, useSearchHistory } from "@/hooks/useStores";
import { clearHistory } from "@/services/browserStores";
import type { Place } from "@/types/room";
import { RecentHistory } from "./RecentHistory";

vi.mock("@/hooks/useStores", () => ({
  useSearchHistory: vi.fn(),
  usePlaceHistory: vi.fn(),
}));
vi.mock("@/services/browserStores", () => ({
  clearHistory: vi.fn(),
}));

const SEARCH_GROUP = "Tìm gần đây";
const PLACE_GROUP = "Địa điểm gần đây";
const CLEAR_LABEL = "Xóa lịch sử";

function place(n: string): Place {
  return { n, a: `${n} address`, lat: 10.77, lng: 106.66 };
}

function show(searches: readonly string[], places: readonly Place[]) {
  vi.mocked(useSearchHistory).mockReturnValue(searches);
  vi.mocked(usePlaceHistory).mockReturnValue(places);
  const onSearch = vi.fn<(text: string) => void>();
  const onPlace = vi.fn<(p: Place) => void>();
  const view = render(<RecentHistory onSearch={onSearch} onPlace={onPlace} />);
  return { onSearch, onPlace, container: view.container };
}

beforeEach(() => {
  vi.mocked(useSearchHistory).mockReset();
  vi.mocked(usePlaceHistory).mockReset();
  vi.mocked(clearHistory).mockReset();
});

afterEach(() => {
  cleanup();
});

describe("RecentHistory - normal", () => {
  it("shows every recent search as a chip", () => {
    show(["quan 1", "binh thanh"], []);
    expect(screen.getByText("quan 1")).not.toBeNull();
    expect(screen.getByText("binh thanh")).not.toBeNull();
  });

  it("shows every recent place as a chip", () => {
    show([], [place("Bach Khoa"), place("Ben Thanh")]);
    expect(screen.getByText("Bach Khoa")).not.toBeNull();
    expect(screen.getByText("Ben Thanh")).not.toBeNull();
  });

  it("shows both groups when searches and places exist", () => {
    show(["quan 1"], [place("Bach Khoa")]);
    expect(screen.getByRole("group", { name: SEARCH_GROUP })).not.toBeNull();
    expect(screen.getByRole("group", { name: PLACE_GROUP })).not.toBeNull();
  });

  it("reports the search text when a search chip is clicked", () => {
    const { onSearch, onPlace } = show(["quan 1", "binh thanh"], []);
    fireEvent.click(screen.getByText("binh thanh"));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith("binh thanh");
    expect(onPlace).not.toHaveBeenCalled();
  });

  it("reports the whole place when a place chip is clicked", () => {
    const target = place("Ben Thanh");
    const { onSearch, onPlace } = show([], [place("Bach Khoa"), target]);
    fireEvent.click(screen.getByText("Ben Thanh"));
    expect(onPlace).toHaveBeenCalledTimes(1);
    expect(onPlace).toHaveBeenCalledWith(target);
    expect(onSearch).not.toHaveBeenCalled();
  });

  it("clears the history when the clear button is clicked", () => {
    show(["quan 1"], [place("Bach Khoa")]);
    fireEvent.click(screen.getByText(CLEAR_LABEL));
    expect(clearHistory).toHaveBeenCalledTimes(1);
  });
});

describe("RecentHistory - boundary", () => {
  it("renders nothing when there are no searches and no places", () => {
    const { container } = show([], []);
    expect(container.firstChild).toBeNull();
  });

  it("shows no clear button when there is no history", () => {
    show([], []);
    expect(screen.queryByText(CLEAR_LABEL)).toBeNull();
  });

  it("shows only the search group when there is exactly one search and no places", () => {
    show(["quan 1"], []);
    expect(screen.getByRole("group", { name: SEARCH_GROUP })).not.toBeNull();
    expect(screen.queryByRole("group", { name: PLACE_GROUP })).toBeNull();
    expect(screen.getByText(CLEAR_LABEL)).not.toBeNull();
  });

  it("shows only the place group when there is exactly one place and no searches", () => {
    show([], [place("Bach Khoa")]);
    expect(screen.getByRole("group", { name: PLACE_GROUP })).not.toBeNull();
    expect(screen.queryByRole("group", { name: SEARCH_GROUP })).toBeNull();
    expect(screen.getByText(CLEAR_LABEL)).not.toBeNull();
  });

  it("shows both groups with exactly one item each", () => {
    show(["quan 1"], [place("Bach Khoa")]);
    expect(screen.getByRole("group", { name: SEARCH_GROUP })).not.toBeNull();
    expect(screen.getByRole("group", { name: PLACE_GROUP })).not.toBeNull();
  });

  it("keeps the order of the searches as given", () => {
    show(["first", "second", "third"], []);
    const group = screen.getByRole("group", { name: SEARCH_GROUP });
    const text = group.textContent ?? "";
    expect(text.indexOf("first")).toBeLessThan(text.indexOf("second"));
    expect(text.indexOf("second")).toBeLessThan(text.indexOf("third"));
  });

  it("renders a large history without dropping chips", () => {
    const many = Array.from({ length: 50 }, (_: unknown, i: number) => `search ${i}`);
    show(many, []);
    const group = screen.getByRole("group", { name: SEARCH_GROUP });
    expect(group.querySelectorAll("button")).toHaveLength(50);
  });
});

describe("RecentHistory - errors", () => {
  it("does not call any handler or clear the history when it is only rendered", () => {
    const { onSearch, onPlace } = show(["quan 1"], [place("Bach Khoa")]);
    expect(onSearch).not.toHaveBeenCalled();
    expect(onPlace).not.toHaveBeenCalled();
    expect(clearHistory).not.toHaveBeenCalled();
  });

  it("does not report a search or place when the clear button is clicked", () => {
    const { onSearch, onPlace } = show(["quan 1"], [place("Bach Khoa")]);
    fireEvent.click(screen.getByText(CLEAR_LABEL));
    expect(onSearch).not.toHaveBeenCalled();
    expect(onPlace).not.toHaveBeenCalled();
  });

  it("still reports a search whose text is only spaces", () => {
    const { onSearch } = show(["   "], []);
    const group = screen.getByRole("group", { name: SEARCH_GROUP });
    const chip = group.querySelector("button");
    expect(chip).not.toBeNull();
    if (chip) fireEvent.click(chip);
    expect(onSearch).toHaveBeenCalledWith("   ");
  });

  it("hides the search group when the store returns no searches", () => {
    show([], [place("Bach Khoa")]);
    expect(screen.queryByText(SEARCH_GROUP)).toBeNull();
  });
});
