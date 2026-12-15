import { describe, expect, it } from "vitest";
import type { Room } from "../../domain/room.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import type { RoomScorer, ScoredRoom } from "../scoring/room-scorer.js";
import { LOW_TRUST_THRESHOLD, SearchEngine, type EngineInput } from "./search-engine.js";

const room = (id: string, price: number, trustScore: number) =>
  ({ id, price, trustScore, status: "AVAILABLE" }) as Room;

/** score = evaluation.total, used only when the search is analyzed */
const engineWith = (rooms: Room[], scores: Record<string, number>) =>
  new SearchEngine(
    { findAll: async () => rooms } as unknown as RoomRepository,
    {
      scoreRooms: async (list: readonly Room[]): Promise<ScoredRoom[]> =>
        list.map((r) => ({
          room: r,
          commutes: [],
          minutes: 10,
          evaluation: { total: scores[r.id] ?? 0 } as ScoredRoom["evaluation"],
        })),
    } as unknown as RoomScorer,
  );

const input = (analyze: boolean): EngineInput => ({
  budget: 10_000_000,
  filters: { districts: [], minArea: null, amenities: [], roomType: null },
  importance: { budget: "medium", commute: "medium", quiet: "medium", traffic: "medium" },
  destinations: [{ name: "A", address: "A", lat: 10.77, lng: 106.66, priority: 1 }],
  analyze,
});

const ids = (rooms: { room: Room }[]) => rooms.map((r) => r.room.id);
const LOW = LOW_TRUST_THRESHOLD - 1;

describe("search ranking drops reported rooms", () => {
  const rooms = [room("1", 2_000_000, LOW), room("2", 3_000_000, 90), room("3", 4_000_000, 80)];

  it("price order: the cheapest room goes last when its trustScore is low", async () => {
    const { results } = await engineWith(rooms, {}).run(input(false));
    expect(ids(results)).toEqual(["2", "3", "1"]);
  });

  it("score order: the best-scored room goes last when its trustScore is low", async () => {
    const { results } = await engineWith(rooms, { "1": 95, "2": 70, "3": 80 }).run(input(true));
    expect(ids(results)).toEqual(["3", "2", "1"]);
  });

  it("a room exactly at the threshold keeps its place", async () => {
    const edge = [room("1", 2_000_000, LOW_TRUST_THRESHOLD), room("2", 3_000_000, 90)];
    const { results } = await engineWith(edge, {}).run(input(false));
    expect(ids(results)).toEqual(["1", "2"]);
  });

  it("keeps the order inside the low-trust group and does not hide any room", async () => {
    const all = [room("1", 3_000_000, LOW), room("2", 2_000_000, 10), room("3", 4_000_000, 90)];
    const { results } = await engineWith(all, {}).run(input(false));
    expect(ids(results)).toEqual(["3", "2", "1"]);
  });
});
