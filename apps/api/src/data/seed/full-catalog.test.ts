import request from "supertest";
import { describe, expect, it } from "vitest";
import type { ResultDto, NearMatchDto } from "../../modules/searches/search.mapper.js";
import { createTestApp } from "../../test-utils/test-app.js";
import { createSeedData } from "./index.js";

const BACH_KHOA = { name: "ĐH Bách Khoa", lat: 10.7721, lng: 106.6604, priority: 1 };
const available = createSeedData().rooms.filter((room) => room.status === "AVAILABLE");

async function search(body: object) {
  const { app } = await createTestApp();
  const response = await request(app).post("/api/v1/searches").send(body);
  expect(response.status).toBe(201);
  return response.body as { results: ResultDto[]; nearMatches: NearMatchDto[] };
}

const ids = (items: ResultDto[]) => items.map((item) => item.room.id).sort();

describe("searches on the full demo catalogue", () => {
  it("returns every available room for a budget above all rents", async () => {
    const { results } = await search({ budget: 1_000_000_000 });
    expect(results).toHaveLength(112);
    expect(ids(results)).toEqual(available.map((room) => room.id).sort());
  });

  it("returns exactly the rooms matching the price, district and amenity of a query", async () => {
    const { results } = await search({ query: "phòng từ 3 đến 5 triệu ở quận 10 có máy lạnh" });
    const expected = available.filter(
      (room) =>
        room.price >= 3_000_000 &&
        room.price <= 5_000_000 &&
        room.district === "Quận 10" &&
        room.amenities.includes("Máy lạnh"),
    );
    expect(expected.length).toBeGreaterThan(0);
    expect(ids(results)).toEqual(expected.map((room) => room.id).sort());
  });

  it("scores every result of an analyzed search and orders them by score", async () => {
    const { results } = await search({
      budget: 4_000_000,
      destinations: [BACH_KHOA],
      analyze: true,
    });
    expect(results).toHaveLength(available.filter((room) => room.price <= 4_000_000).length);
    const totals = results.map((item) => item.evaluation?.total ?? -1);
    expect(totals.every((total) => total >= 0 && total <= 100)).toBe(true);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
  });

  it("keeps every near match inside the rule: at most 3, up to 15% over, clearly closer", async () => {
    const budget = 4_000_000;
    const { results, nearMatches } = await search({
      budget,
      destinations: [BACH_KHOA],
      analyze: true,
    });
    const average =
      results.reduce((sum, item) => sum + (item.commutes[0]?.motorbike.minutes ?? 0), 0) /
      results.length;
    expect(nearMatches.length).toBeLessThanOrEqual(3);
    for (const near of nearMatches) {
      expect(near.room.price).toBeGreaterThan(budget);
      expect(near.room.price).toBeLessThanOrEqual(budget * 1.15);
      expect(near.commutes[0]?.motorbike.minutes).toBeLessThanOrEqual(average * 0.7);
      expect(near.overBudget).toBe(near.room.price - budget);
    }
  });
});
