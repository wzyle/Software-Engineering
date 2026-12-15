import { describe, expect, it, vi } from "vitest";
import { ROUTES, searchContext } from "./routes";

describe("Normal", () => {
  it("links to the public pages and both listings addresses", () => {
    expect(ROUTES).toMatchObject({
      home: "/",
      search: "/tim-phong",
      compare: "/so-sanh",
      saved: "/phong-da-luu",
      password: "/doi-mat-khau",
      listings: "/tin-dang-cua-toi",
      myListings: "/tin-cua-toi",
    });
  });

  it("opens a numeric room directly without a search", () => {
    expect(ROUTES.room(42)).toBe("/phong/42");
  });

  it("identifies a search without a source page", () => {
    expect(searchContext("s42")).toBe("?searchId=s42");
  });

  it("keeps the sentence alone on a room link", () => {
    const from = new URLSearchParams({ q: "near campus" });
    expect(ROUTES.room("r7", "s42", from)).toBe("/phong/r7?searchId=s42&q=near+campus");
  });

  it("keeps chips alone on a comparison link", () => {
    const filters = '{"parking":true}';
    const from = new URLSearchParams({ filters });
    const url = new URL(ROUTES.compareSearch("s42", from), "https://example.test");
    expect(url.pathname).toBe("/so-sanh");
    expect(Object.fromEntries(url.searchParams)).toEqual({ searchId: "s42", filters });
  });

  it("restores the sentence and chips for the requested search without changing the source", () => {
    const q = "phòng A+B & C #1";
    const filters = '{"price":4000000}';
    const from = new URLSearchParams({ searchId: "old", q, filters, page: "3" });
    const original = from.toString();
    const url = new URL(ROUTES.searchSnapshot("new", from), "https://example.test");
    expect(url.pathname).toBe("/tim-phong");
    expect(Object.fromEntries(url.searchParams)).toEqual({ searchId: "new", q, filters });
    expect(from.toString()).toBe(original);
  });
});

describe("Boundary (BVA)", () => {
  it("leaves off the query when the search ID is missing, null or empty", () => {
    const from = new URLSearchParams({ q: "room", filters: "{}" });
    for (const id of [undefined, null, ""]) {
      expect(searchContext(id, from)).toBe("");
      expect(ROUTES.room(1, id, from)).toBe("/phong/1");
      expect(ROUTES.compareSearch(id, from)).toBe("/so-sanh");
      expect(ROUTES.searchSnapshot(id, from)).toBe("/tim-phong");
    }
  });

  it("keeps a one-character search ID even when the source is empty", () => {
    expect(searchContext("0", new URLSearchParams())).toBe("?searchId=0");
  });

  it("omits empty fields and preserves single-character values", () => {
    expect(searchContext("s", new URLSearchParams("q=&filters="))).toBe("?searchId=s");
    expect(searchContext("s", new URLSearchParams("q=x&filters="))).toBe("?searchId=s&q=x");
    expect(searchContext("s", new URLSearchParams("q=&filters=0"))).toBe("?searchId=s&filters=0");
  });

  it("preserves numeric room IDs at and around zero", () => {
    expect(ROUTES.room(-1)).toBe("/phong/-1");
    expect(ROUTES.room(0)).toBe("/phong/0");
    expect(ROUTES.room(1)).toBe("/phong/1");
  });
});

describe("Errors", () => {
  it("prevents query delimiters in a search ID from injecting fields or a fragment", () => {
    const id = "s&filters=fake#fragment";
    const url = new URL(ROUTES.searchSnapshot(id), "https://example.test");
    expect([...url.searchParams]).toEqual([["searchId", id]]);
    expect(url.hash).toBe("");
  });

  it("propagates a source read failure instead of returning a partial link", () => {
    const from = new URLSearchParams();
    const failure = new Error("Cannot read chips");
    from.get = vi.fn((key: string): string | null => {
      if (key === "filters") throw failure;
      return "room";
    });
    expect(() => ROUTES.compareSearch("s42", from)).toThrow(failure);
  });
});
