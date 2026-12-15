import { describe, expect, it, vi } from "vitest";
import { ROUTES } from "@/app/routes";
import { isNavActive, NAV_ITEMS, type NavItem } from "./navItems";

function activeKeys(pathname: string) {
  return NAV_ITEMS.filter((item: NavItem) => isNavActive(item, pathname)).map(
    (item: NavItem) => item.key,
  );
}

describe("Normal", () => {
  it("links the three navigation items to their respective pages", () => {
    expect(NAV_ITEMS.map(({ key, to }: NavItem) => [key, to])).toEqual([
      ["search", ROUTES.search],
      ["saved", ROUTES.saved],
      ["compare", ROUTES.compare],
    ]);
  });

  it("marks only search as current on the search page", () => {
    expect(activeKeys(ROUTES.search)).toEqual(["search"]);
  });

  it("keeps search current while viewing a room", () => {
    expect(activeKeys(ROUTES.room(42))).toEqual(["search"]);
  });

  it("marks only saved as current even though its path starts with the room prefix", () => {
    expect(activeKeys(ROUTES.saved)).toEqual(["saved"]);
  });

  it("marks only compare as current on the comparison page", () => {
    expect(activeKeys(ROUTES.compare)).toEqual(["compare"]);
  });

  it("leaves every item inactive on the password page", () => {
    expect(activeKeys(ROUTES.password)).toEqual([]);
  });
});

describe("Boundary (BVA)", () => {
  it("leaves every item inactive for an empty pathname or the site root", () => {
    expect(activeKeys("")).toEqual([]);
    expect(activeKeys("/")).toEqual([]);
  });

  it("requires the entire room prefix and a slash before any child segment", () => {
    expect(activeKeys("/phon")).toEqual([]);
    expect(activeKeys("/phong")).toEqual(["search"]);
    expect(activeKeys("/phongx")).toEqual([]);
    expect(activeKeys("/phong/")).toEqual(["search"]);
    expect(activeKeys("/phong/0")).toEqual(["search"]);
  });

  it("recognizes children of the longest navigation path without matching longer names", () => {
    expect(activeKeys("/phong-da-lu")).toEqual([]);
    expect(activeKeys("/phong-da-luu")).toEqual(["saved"]);
    expect(activeKeys("/phong-da-luu/")).toEqual(["saved"]);
    expect(activeKeys("/phong-da-luux")).toEqual([]);
    expect(activeKeys("/phong-da-luu/1/details")).toEqual(["saved"]);
  });

  it("leaves an item with zero prefixes inactive even at its destination", () => {
    const item: NavItem = { ...NAV_ITEMS[0], matches: [] };
    expect(isNavActive(item, item.to)).toBe(false);
  });
});

describe("Errors", () => {
  it("rejects a relative path and a full URL supplied as a pathname", () => {
    expect(activeKeys("phong/42")).toEqual([]);
    expect(activeKeys("https://example.org/phong/42")).toEqual([]);
  });

  it("throws when the pathname is null", () => {
    // @ts-expect-error Exercise a caller that violates the pathname contract.
    expect(() => isNavActive(NAV_ITEMS[0], null)).toThrow(TypeError);
  });

  it("propagates an error when the item cannot supply its route prefixes", () => {
    const failure = new Error("Route prefixes unavailable");
    const readMatches = vi.fn((): readonly string[] => {
      throw failure;
    });
    const item: NavItem = {
      ...NAV_ITEMS[0],
      get matches() {
        return readMatches();
      },
    };
    expect(() => isNavActive(item, item.to)).toThrow(failure);
  });
});
