import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { ExternalServiceError } from "../../common/http.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import type { GeminiClient } from "../../infrastructure/clients/gemini.client.js";
import {
  IMPORTANCE_MEDIUM,
  KINH_TE,
  createTestApp,
  type TestApp,
  type TestAppOptions,
} from "../../test-utils/test-app.js";
import { rid } from "../../test-utils/ids.js";

async function createSearch(app: TestApp["app"], destinations: unknown[] = [KINH_TE]) {
  const response = await request(app).post("/api/v1/searches").send({
    query: "Phòng dưới 4 triệu có máy lạnh",
    budget: 4_000_000,
    importance: IMPORTANCE_MEDIUM,
    destinations,
  });
  return response.body.searchId as string;
}

describe("GET /api/v1/rooms/:roomId", () => {
  it("returns the room with all detail fields and no commute data without searchId", async () => {
    const { app } = await createTestApp();
    const response = await request(app).get(`/api/v1/rooms/${rid(1)}`);
    expect(response.status).toBe(200);
    expect(response.body.room).toEqual({
      id: rid(1),
      title: "Phòng có gác gần Bách Khoa",
      address: "125/4 Tô Hiến Thành, P.13, Quận 10",
      district: "Quận 10",
      price: 3_800_000,
      area: 22,
      amenities: ["Máy lạnh", "Gác lửng", "WC riêng", "Giờ giấc tự do", "Chỗ để xe"],
      images: [],
      lat: 10.7742,
      lng: 106.6665,
      status: "AVAILABLE",
      dimensions: "4 × 5,5 m",
      fees: { electricity: 3800, water: 100000, internet: 100000, parking: 0 },
      depositMonths: 1,
      pros: "Đúng ngân sách, có máy lạnh và gác.",
      cons: "Không có máy giặt riêng.",
      host: { name: "Chị Lan", phone: "0909 412 128", zalo: "0909412128" },
      source: { name: "Nhóm cho thuê phòng Quận 10", url: "https://example.com/tin-dang/phong-1" },
      updatedAt: "2026-11-12T09:30:00.000Z",
    });
    expect(response.body).not.toHaveProperty("commutes");
    expect(response.body).not.toHaveProperty("evaluation");
  });

  it("adds commutes and evaluation when a searchId is given", async () => {
    const { app } = await createTestApp();
    const searchId = await createSearch(app);
    const response = await request(app)
      .get(`/api/v1/rooms/${rid(4)}`)
      .query({ searchId });
    expect(response.status).toBe(200);
    expect(response.body.commutes).toHaveLength(1);
    expect(response.body.commutes[0]).toMatchObject({
      destinationName: KINH_TE.name,
      metro: { available: true, station: "Văn Thánh" },
    });
    expect(response.body.evaluation).toMatchObject({ total: 85, label: "Rất phù hợp" });
  });

  it("returns an evaluation without commutes when the search has no destination", async () => {
    const { app } = await createTestApp();
    const searchId = await createSearch(app, []);
    const response = await request(app)
      .get(`/api/v1/rooms/${rid(4)}`)
      .query({ searchId });
    expect(response.body.commutes).toEqual([]);
    expect(response.body.evaluation).toBeNull(); // v0.2: no destination means no evaluation
  });

  it("never exposes internal fields", async () => {
    const { app } = await createTestApp();
    const { body } = await request(app).get(`/api/v1/rooms/${rid(1)}`);
    for (const hidden of ["_id", "__v", "noiseScore", "trafficScore", "location", "createdAt"]) {
      expect(body.room).not.toHaveProperty(hidden);
    }
  });

  it("returns 404 for an unknown room", async () => {
    const { app } = await createTestApp();
    const response = await request(app).get(`/api/v1/rooms/${rid(999)}`);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404 for a REMOVED room but still shows a RENTED one", async () => {
    const rooms = createSeedRooms().map((room) =>
      room.id === rid(1)
        ? { ...room, status: "REMOVED" as const }
        : room.id === rid(2)
          ? { ...room, status: "RENTED" as const }
          : room,
    );
    const { app } = await createTestApp({ rooms });
    expect((await request(app).get(`/api/v1/rooms/${rid(1)}`)).status).toBe(404);
    const rented = await request(app).get(`/api/v1/rooms/${rid(2)}`);
    expect(rented.status).toBe(200);
    expect(rented.body.room.status).toBe("RENTED");
  });

  it("returns 404 when the searchId is unknown", async () => {
    const { app } = await createTestApp();
    const response = await request(app)
      .get(`/api/v1/rooms/${rid(1)}`)
      .query({ searchId: "nope" });
    expect(response.status).toBe(404);
  });
});

describe("POST /api/v1/rooms/compare", () => {
  it("compares rooms in the requested order with commutes, evaluation and a summary", async () => {
    const { app } = await createTestApp();
    const searchId = await createSearch(app);
    const response = await request(app)
      .post("/api/v1/rooms/compare")
      .send({ roomIds: [rid(3), rid(1), rid(4)], searchId });

    expect(response.status).toBe(200);
    expect(response.body.rooms.map((r: { room: { id: string } }) => r.room.id)).toEqual([
      rid(3),
      rid(1),
      rid(4),
    ]);
    const first = response.body.rooms[0];
    expect(first.room).toEqual(
      expect.objectContaining({
        fees: { electricity: 4000, water: 100000, internet: 0, parking: 50000 },
        depositMonths: 2,
      }),
    );
    expect(first.room).not.toHaveProperty("host");
    expect(first.commutes).toHaveLength(1);
    expect(first.evaluation.criteria).toHaveLength(4);

    // room 4 scores 85 for ĐH Kinh tế, 2.9 triệu is the cheapest of 3.6 / 3.8 / 2.9
    expect(response.body.summary).toMatchObject({
      bestOverall: rid(4),
      bestPrice: rid(4),
    });
    expect([rid(1), rid(3), rid(4)]).toContain(response.body.summary.bestCommute);
    expect(response.body.summary.explanation).toContain("Phòng yên tĩnh Xô Viết Nghệ Tĩnh");
    expect(response.body.summary.explanation).toContain("85/100");
  });

  it("chooses the closest room as bestCommute and names the cheapest separately", async () => {
    const { app } = await createTestApp();
    const searchId = await createSearch(app);
    const response = await request(app)
      .post("/api/v1/rooms/compare")
      .send({ roomIds: [rid(10), rid(2)], searchId });
    // room 10 is 3 minutes away, room 2 is the cheapest
    expect(response.body.summary).toMatchObject({ bestCommute: rid(10), bestPrice: rid(2) });
    expect(response.body.summary.explanation).toContain("giá thấp nhất");
    expect(response.body.summary.explanation).toContain("gần điểm đến nhất");
  });

  it("returns bestCommute null when the search has no destination", async () => {
    const { app } = await createTestApp();
    const searchId = await createSearch(app, []);
    const response = await request(app)
      .post("/api/v1/rooms/compare")
      .send({ roomIds: [rid(1), rid(2)], searchId });
    expect(response.status).toBe(200);
    expect(response.body.summary.bestCommute).toBeNull();
    expect(response.body.rooms[0].commutes).toEqual([]);
  });

  describe("422 when the number of rooms is not 2 to 4", () => {
    it.each([
      ["no rooms", []],
      ["one room", [rid(1)]],
      ["five rooms", [rid(1), rid(2), rid(3), rid(4), rid(5)]],
      ["duplicated ids", [rid(1), rid(1)]],
    ])("rejects %s", async (_name, roomIds) => {
      const { app } = await createTestApp();
      const searchId = await createSearch(app);
      const response = await request(app).post("/api/v1/rooms/compare").send({ roomIds, searchId });
      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe("UNPROCESSABLE_ENTITY");
    });

    it("accepts exactly 2 and exactly 4 rooms", async () => {
      const { app } = await createTestApp();
      const searchId = await createSearch(app);
      for (const roomIds of [
        [rid(1), rid(2)],
        [rid(1), rid(2), rid(3), rid(4)],
      ]) {
        const response = await request(app)
          .post("/api/v1/rooms/compare")
          .send({ roomIds, searchId });
        expect(response.status).toBe(200);
      }
    });
  });

  describe("404 errors", () => {
    it("returns 404 when a room does not exist", async () => {
      const { app } = await createTestApp();
      const searchId = await createSearch(app);
      const response = await request(app)
        .post("/api/v1/rooms/compare")
        .send({ roomIds: [rid(1), "999"], searchId });
      expect(response.status).toBe(404);
      expect(response.body.error.message).toContain("999");
    });

    it("returns 404 when a room is REMOVED", async () => {
      const rooms = createSeedRooms().map((room) =>
        room.id === rid(2) ? { ...room, status: "REMOVED" as const } : room,
      );
      const { app } = await createTestApp({ rooms });
      const searchId = await createSearch(app);
      const response = await request(app)
        .post("/api/v1/rooms/compare")
        .send({ roomIds: [rid(1), rid(2)], searchId });
      expect(response.status).toBe(404);
    });

    it("returns 404 when the searchId is unknown", async () => {
      const { app } = await createTestApp();
      const response = await request(app)
        .post("/api/v1/rooms/compare")
        .send({ roomIds: [rid(1), rid(2)], searchId: "nope" });
      expect(response.status).toBe(404);
    });
  });

  describe("400 validation errors", () => {
    it.each([
      ["missing roomIds", { searchId: "search-1" }],
      ["roomIds not a list", { roomIds: "1,2", searchId: "search-1" }],
      ["roomIds with a number", { roomIds: [1, 2], searchId: "search-1" }],
      ["missing searchId", { roomIds: [rid(1), rid(2)] }],
      ["blank searchId", { roomIds: [rid(1), rid(2)], searchId: "" }],
    ])("rejects %s", async (_name, payload) => {
      const { app } = await createTestApp();
      const response = await request(app).post("/api/v1/rooms/compare").send(payload);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("explanation", () => {
    const gemini = (generateText: GeminiClient["generateText"]): TestAppOptions => ({
      clients: { gemini: { generateText } },
    });

    it("uses Gemini's text when it answers", async () => {
      const generateText = vi.fn().mockResolvedValue("  Phòng 4 là lựa chọn tốt nhất.  ");
      const { app } = await createTestApp(gemini(generateText));
      const searchId = await createSearch(app);
      generateText.mockClear(); // creating the search also asks Gemini to parse the query
      const response = await request(app)
        .post("/api/v1/rooms/compare")
        .send({ roomIds: [rid(1), rid(4)], searchId });
      expect(response.body.summary.explanation).toBe("Phòng 4 là lựa chọn tốt nhất.");
      expect(generateText).toHaveBeenCalledTimes(1);
    });

    it("falls back to the template when Gemini fails", async () => {
      const generateText = vi
        .fn()
        .mockRejectedValue(new ExternalServiceError("gemini", "timed out"));
      const { app } = await createTestApp(gemini(generateText));
      const searchId = await createSearch(app);
      const response = await request(app)
        .post("/api/v1/rooms/compare")
        .send({ roomIds: [rid(1), rid(4)], searchId });
      expect(response.status).toBe(200);
      expect(response.body.summary.explanation).toContain("phù hợp nhất");
    });
  });
});
