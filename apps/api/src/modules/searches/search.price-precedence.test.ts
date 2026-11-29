import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestApp } from "../../test-utils/test-app.js";

interface Case {
  name: string;
  body: object;
  min: number | null;
  max: number | null;
}

const CASES: Case[] = [
  {
    name: "budget over a lower upper price in the query",
    body: { query: "phòng dưới 3 triệu", budget: 4_000_000 },
    min: null,
    max: 4_000_000,
  },
  {
    name: "priceRange.max over the query",
    body: { query: "phòng dưới 3 triệu", priceRange: { max: 4_000_000 } },
    min: null,
    max: 4_000_000,
  },
  {
    name: "priceRange.min over the query",
    body: { query: "phòng trên 3 triệu", priceRange: { min: 3_500_000 } },
    min: 3_500_000,
    max: null,
  },
  {
    name: "a requested bound next to the other bound of the query",
    body: { query: "phòng từ 3 đến 5 triệu", budget: 4_000_000 },
    min: 3_000_000,
    max: 4_000_000,
  },
  {
    name: "a requested lower bound that contradicts the query",
    body: { query: "phòng dưới 3 triệu", priceRange: { min: 3_500_000 } },
    min: 3_500_000,
    max: null,
  },
  {
    name: "a budget without a query",
    body: { budget: 4_000_000 },
    min: null,
    max: 4_000_000,
  },
];

describe("a price in the request wins over the price in the query", () => {
  it.each(CASES)("$name", async ({ body, min, max }) => {
    const { app } = await createTestApp();
    const created = await request(app).post("/api/v1/searches").send(body);

    expect(created.status).toBe(201);
    expect(created.body.parsed.budget).toBe(max);
    expect(created.body.parsed.priceRange).toEqual({
      min,
      max,
      minInclusive: true,
      maxInclusive: true,
    });
    const prices: number[] = created.body.results.map(
      (item: { room: { price: number } }) => item.room.price,
    );
    expect(prices.length).toBeGreaterThan(0);
    for (const price of prices) {
      if (min !== null) expect(price).toBeGreaterThanOrEqual(min);
      if (max !== null) expect(price).toBeLessThanOrEqual(max);
    }

    const saved = await request(app).get(`/api/v1/searches/${created.body.searchId}`);
    expect(saved.body.parsed).toEqual(created.body.parsed);
  });
});
