import { describe, expect, it } from "vitest";
import { ROUTES } from "./routes";

describe("search links keep the sentence and chips (D04)", () => {
  const from = new URLSearchParams({ searchId: "s1", q: "phòng dưới 4 triệu", filters: '{"a":1}' });

  it("carries q and filters back to the search page", () => {
    const url = new URL(ROUTES.searchSnapshot("s1", from), "http://x");
    expect(url.pathname).toBe("/tim-phong");
    expect(url.searchParams.get("searchId")).toBe("s1");
    expect(url.searchParams.get("q")).toBe("phòng dưới 4 triệu");
    expect(url.searchParams.get("filters")).toBe('{"a":1}');
  });

  it("carries them through a room link too", () => {
    const url = new URL(ROUTES.room("r1", "s1", from), "http://x");
    expect(url.searchParams.get("q")).toBe("phòng dưới 4 triệu");
  });

  it("adds nothing when the source has no q or filters, or no search", () => {
    expect(ROUTES.searchSnapshot("s1", new URLSearchParams({ searchId: "s1" }))).toBe(
      "/tim-phong?searchId=s1",
    );
    expect(ROUTES.searchSnapshot("s1")).toBe("/tim-phong?searchId=s1");
    expect(ROUTES.searchSnapshot(null, from)).toBe("/tim-phong");
  });
});
