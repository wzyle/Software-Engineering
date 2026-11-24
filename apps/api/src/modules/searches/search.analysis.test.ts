import request from "supertest";
import { describe, expect, it } from "vitest";
import type { Room } from "../../domain/room.js";
import {
  DEST_A,
  DEST_B,
  FIXTURE,
  createFixtureRooms,
  fixtureId,
  makeRoom,
} from "../../test-utils/fixtures.js";
import { createTestApp } from "../../test-utils/test-app.js";

interface Item {
  room: { id: string };
  commutes: Array<{ motorbike: { minutes: number } }>;
  evaluation: {
    total: number;
    label: string;
    criteriaMet: number;
    criteria: Array<{ key: string; importance: string; score: number; reason: string }>;
  } | null;
}
interface NearItem extends Item {
  overBudget: number;
  closerByMinutes: number;
}

async function run(body: object, rooms: readonly Room[] = createFixtureRooms()) {
  const { app } = await createTestApp({ rooms });
  const response = await request(app).post("/api/v1/searches").send(body);
  return {
    status: response.status,
    results: (response.body.results ?? []) as Item[],
    nearMatches: (response.body.nearMatches ?? []) as NearItem[],
    body: response.body,
  };
}

const ids = (items: Array<{ room: { id: string } }>) => items.map((item) => item.room.id);
const AC = { amenities: ["Máy lạnh"] };
const analyzed = { budget: 4_000_000, destinations: [DEST_A], analyze: true };

describe("analysis: when evaluation exists", () => {
  it("is null for every room when analyze is false, even with a budget and a destination", async () => {
    const { results, nearMatches, body } = await run({ ...analyzed, analyze: false });
    expect(body.analyzed).toBe(false);
    expect(results.every((r) => r.evaluation === null)).toBe(true);
    expect(nearMatches).toEqual([]);
  });

  it("is null when analyze is true but there is no destination (commutes is [])", async () => {
    const { results, body } = await run({ budget: 4_000_000, analyze: true });
    expect(body.analyzed).toBe(true);
    expect(results.length).toBeGreaterThan(0);
    for (const item of results) {
      expect(item.evaluation).toBeNull();
      expect(item.commutes).toEqual([]);
    }
  });

  it("is null when analyze is true but no budget is known, while commutes are still returned", async () => {
    const { results, nearMatches } = await run({
      filters: AC,
      destinations: [DEST_A],
      analyze: true,
    });
    expect(results.length).toBeGreaterThan(0);
    for (const item of results) {
      expect(item.evaluation).toBeNull();
      expect(item.commutes).toHaveLength(1);
    }
    expect(nearMatches).toEqual([]);
  });

  it("is computed with a budget and a destination when analyze is true", async () => {
    const { results, body } = await run({ ...analyzed, filters: AC });
    expect(body.analyzed).toBe(true);
    expect(results).toHaveLength(4);
    for (const item of results) {
      expect(item.evaluation?.criteria.map((c) => c.key)).toEqual([
        "budget",
        "commute",
        "quiet",
        "traffic",
      ]);
      expect(item.evaluation?.label).toMatch(/Rất phù hợp|Phù hợp|Tạm được/);
      expect(typeof item.evaluation?.criteria[0]?.reason).toBe("string");
    }
  });

  it("defaults the importance of all four criteria to medium", async () => {
    const { results } = await run({ ...analyzed, filters: AC });
    const importance = results[0]?.evaluation?.criteria.map((c) => c.importance);
    expect(importance).toEqual(["medium", "medium", "medium", "medium"]);
  });

  it("keeps a given importance and defaults the missing criteria", async () => {
    const { results } = await run({
      ...analyzed,
      filters: AC,
      importance: { budget: "high", commute: "low" },
    });
    expect(results[0]?.evaluation?.criteria.map((c) => c.importance)).toEqual([
      "high",
      "low",
      "medium",
      "medium",
    ]);
  });
});

describe("analysis: ordering", () => {
  it("sorts by evaluation.total descending, closer rooms first with equal budget fit", async () => {
    const { results } = await run({ ...analyzed, filters: AC });
    const totals = results.map((r) => r.evaluation?.total ?? 0);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
    // all four have the same budget fit, so the nearest room (12 minutes) has the best score
    expect(ids(results)[0]).toBe(fixtureId(FIXTURE.AC_FASTEST));
    expect(ids(results).at(-1)).toBe(fixtureId(FIXTURE.AC_SLOWEST));
  });

  it("sorts by price when analyze is false, whatever the scores would be", async () => {
    const { results } = await run({ ...analyzed, analyze: false, filters: AC });
    expect(ids(results)).toEqual([1, 2, 3, 4].map(fixtureId));
  });

  it("breaks equal totals by price, then by room id", async () => {
    // Same place, same noise, and a price under 80% of the budget (full budget score): equal totals.
    const rooms = [
      makeRoom(4, { price: 3_000_000, minutes: 10 }),
      makeRoom(3, { price: 2_500_000, minutes: 10 }),
      makeRoom(2, { price: 2_500_000, minutes: 10 }),
      makeRoom(1, { price: 2_900_000, minutes: 10 }),
    ];
    const { results } = await run({ ...analyzed, budget: 4_000_000 }, rooms);
    const totals = new Set(results.map((r) => r.evaluation?.total));
    expect(totals.size).toBe(1);
    expect(ids(results)).toEqual([2, 3, 1, 4].map(fixtureId));
  });
});

describe("analysis: near matches", () => {
  it("returns the 4.4M room that is much closer than the comparable rooms", async () => {
    // comparable (within budget, air conditioner): 12, 14, 16, 18 minutes, average 15; 6 <= 10.5
    const { nearMatches, results } = await run({ ...analyzed, filters: AC });
    expect(ids(nearMatches)).toEqual([fixtureId(FIXTURE.NEAR)]);
    expect(nearMatches[0]).toMatchObject({ overBudget: 400_000, closerByMinutes: 9 });
    expect(nearMatches[0]?.evaluation).not.toBeNull();
    expect(nearMatches[0]?.commutes).toHaveLength(1);
    expect(ids(results)).not.toContain(fixtureId(FIXTURE.NEAR));
  });

  it("uses only comparable rooms for the average: the same filters, within budget", async () => {
    // Without the air conditioner filter, the 3 minute room without AC becomes comparable.
    const { nearMatches } = await run({ ...analyzed });
    // average (12 + 14 + 16 + 3 + 18) / 5 = 12.6, so 6 minutes is 6.6 closer (7 when rounded)
    expect(nearMatches[0]?.closerByMinutes).toBe(7);
  });

  it("ignores candidates that do not match the filters, and rented or removed rooms", async () => {
    const rooms = [
      ...createFixtureRooms(),
      makeRoom(20, { price: 4_300_000, minutes: 5, amenities: ["WC riêng"] }), // no AC
      makeRoom(21, { price: 4_300_000, minutes: 5, status: "RENTED" }),
      makeRoom(22, { price: 4_300_000, minutes: 5, status: "REMOVED" }),
    ];
    const { nearMatches } = await run({ ...analyzed, filters: AC }, rooms);
    expect(ids(nearMatches)).toEqual([fixtureId(FIXTURE.NEAR)]);
  });

  it("is [] when the search is not analyzed, has no destination, or has no budget", async () => {
    for (const body of [
      { ...analyzed, analyze: false, filters: AC },
      { budget: 4_000_000, analyze: true, filters: AC },
      { destinations: [DEST_A], analyze: true, filters: AC },
    ]) {
      expect((await run(body)).nearMatches).toEqual([]);
    }
  });

  it("is [] when there are no comparable rooms", async () => {
    const rooms = [makeRoom(1, { price: 4_300_000, minutes: 3 })]; // over budget, nothing within it
    const { results, nearMatches } = await run(analyzed, rooms);
    expect(results).toEqual([]);
    expect(nearMatches).toEqual([]);
  });

  describe("the 15% over budget edge", () => {
    const comparable = [30, 30, 30].map((minutes, i) =>
      makeRoom(i + 1, { price: 3_000_000, minutes }),
    );

    it("includes exactly 115% of the budget and excludes one VND more", async () => {
      const rooms = [
        ...comparable,
        makeRoom(10, { price: 4_600_000, minutes: 5 }),
        makeRoom(11, { price: 4_600_001, minutes: 5 }),
      ];
      const { nearMatches } = await run(analyzed, rooms);
      expect(ids(nearMatches)).toEqual([fixtureId(10)]);
      expect(nearMatches[0]?.overBudget).toBe(600_000);
    });

    it("excludes a room that is exactly at the budget (it is a result instead)", async () => {
      const rooms = [...comparable, makeRoom(10, { price: 4_000_000, minutes: 5 })];
      const { nearMatches, results } = await run(analyzed, rooms);
      expect(nearMatches).toEqual([]);
      expect(ids(results)).toContain(fixtureId(10));
    });
  });

  describe("the 70% of the average edge", () => {
    // comparable rooms take 20, 30 and 40 minutes: average 30, so the limit is 21 minutes
    const comparable = [20, 30, 40].map((minutes, i) =>
      makeRoom(i + 1, { price: 3_000_000, minutes }),
    );

    it("includes a room at exactly 70% of the average and excludes a slower one", async () => {
      const rooms = [
        ...comparable,
        makeRoom(10, { price: 4_200_000, minutes: 21 }),
        makeRoom(11, { price: 4_200_000, minutes: 22 }),
      ];
      const { nearMatches } = await run(analyzed, rooms);
      expect(ids(nearMatches)).toEqual([fixtureId(10)]);
      expect(nearMatches[0]?.closerByMinutes).toBe(9);
    });
  });

  it("returns at most 3, the largest closerByMinutes first", async () => {
    const comparable = [30, 30, 30].map((minutes, i) =>
      makeRoom(i + 1, { price: 3_000_000, minutes }),
    );
    const rooms = [
      ...comparable,
      makeRoom(10, { price: 4_100_000, minutes: 8 }),
      makeRoom(11, { price: 4_100_000, minutes: 5 }),
      makeRoom(12, { price: 4_100_000, minutes: 7 }),
      makeRoom(13, { price: 4_100_000, minutes: 6 }),
    ];
    const { nearMatches } = await run(analyzed, rooms);
    expect(ids(nearMatches)).toEqual([11, 13, 12].map(fixtureId));
    expect(nearMatches.map((n) => n.closerByMinutes)).toEqual([25, 24, 23]);
  });

  it("uses the priority-weighted average of the motorbike minutes with several destinations", async () => {
    const body = { ...analyzed, filters: AC, destinations: [DEST_A, DEST_B] };
    const rooms = createFixtureRooms();
    const { results, nearMatches } = await run(body, rooms);
    const weighted = (item: Item) => {
      const [a, b] = item.commutes.map((c) => c.motorbike.minutes);
      return (
        ((a ?? 0) * DEST_A.priority + (b ?? 0) * DEST_B.priority) /
        (DEST_A.priority + DEST_B.priority)
      );
    };
    const average = results.reduce((sum, item) => sum + weighted(item), 0) / results.length;
    for (const near of nearMatches) {
      expect(near.closerByMinutes).toBe(Math.round(average - weighted(near)));
      expect(near.commutes).toHaveLength(2);
    }
    expect(results[0]?.evaluation?.criteria[1]?.reason).toMatch(/trung bình đến 2 điểm đến/);
  });
});
