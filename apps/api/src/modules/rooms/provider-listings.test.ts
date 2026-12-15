import request from "supertest";
import { describe, expect, it } from "vitest";
import type { AuthUser, ResolveSession } from "../../common/require-auth.js";
import type { Room } from "../../domain/room.js";
import { createTestApp } from "../../test-utils/test-app.js";

const PROVIDER_A: AuthUser = { userId: "provider-a", role: "LISTING_PROVIDER" };
const PROVIDER_B: AuthUser = { userId: "provider-b", role: "LISTING_PROVIDER" };
const SEEKER: AuthUser = { userId: "seeker-1", role: "ROOM_SEEKER" };

const resolveSession: ResolveSession = async (token) => {
  if (token === "token-provider-a") return PROVIDER_A;
  if (token === "token-provider-b") return PROVIDER_B;
  if (token === "token-seeker") return SEEKER;
  return null;
};

function makeProviderRoom(overrides: Partial<Room> & Pick<Room, "id" | "title">): Room {
  return {
    providerId: PROVIDER_A.userId,
    address: "123 Lý Thường Kiệt, Quận 10",
    district: "Quận 10",
    location: { lat: 10.772, lng: 106.658 },
    price: 3_500_000,
    area: 22,
    dimensions: "4m x 5.5m",
    roomType: "PHONG_TRO",
    amenities: ["Máy lạnh", "WC riêng"],
    fees: { electricity: 3500, water: 100000, internet: 100000, parking: 120000 },
    depositMonths: 1,
    pros: "Gần trường đại học",
    cons: "Hẻm xe máy",
    noiseScore: 4,
    trafficScore: 5,
    host: { name: "Anh Minh", phone: "0901234567", zalo: "0901234567" },
    source: { name: "Homie", url: "" },
    images: [{ url: "https://example.com/room.jpg", order: 0 }],
    status: "AVAILABLE",
    trustScore: 80,
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    ...overrides,
  };
}

describe("UC2.11 & UC2.13 provider listings", () => {
  const seedRooms: Room[] = [
    makeProviderRoom({
      id: "665000000000000000000101",
      providerId: PROVIDER_A.userId,
      title: "Phòng trọ Quận 10 gần Bách Khoa",
      address: "123 Lý Thường Kiệt, Quận 10",
      district: "Quận 10",
      price: 3_500_000,
      status: "AVAILABLE",
      createdAt: new Date("2026-12-01T10:00:00.000Z"),
    }),
    makeProviderRoom({
      id: "665000000000000000000102",
      providerId: PROVIDER_A.userId,
      title: "Căn hộ mini Thủ Đức",
      address: "45 Võ Văn Ngân, Thủ Đức",
      district: "Thủ Đức",
      price: 4_800_000,
      status: "RENTED",
      createdAt: new Date("2026-12-02T10:00:00.000Z"),
    }),
    makeProviderRoom({
      id: "665000000000000000000103",
      providerId: PROVIDER_A.userId,
      title: "Phòng đã gỡ trước đó",
      address: "99 Nguyễn Trãi, Quận 5",
      district: "Quận 5",
      price: 2_900_000,
      status: "REMOVED",
      createdAt: new Date("2026-12-03T10:00:00.000Z"),
    }),
    makeProviderRoom({
      id: "665000000000000000000104",
      providerId: PROVIDER_B.userId,
      title: "Phòng của chủ tin B",
      address: "12 Điện Biên Phủ, Bình Thạnh",
      district: "Bình Thạnh",
      price: 4_000_000,
      status: "AVAILABLE",
      createdAt: new Date("2026-12-04T10:00:00.000Z"),
    }),
  ];

  it("enforces authentication and LISTING_PROVIDER role on GET /me/listings and DELETE /listings/:roomId", async () => {
    const { app } = await createTestApp({ rooms: seedRooms, resolveSession });

    await request(app).get("/api/v1/me/listings").expect(401);
    await request(app)
      .get("/api/v1/me/listings")
      .set("Authorization", "Bearer token-seeker")
      .expect(403);

    await request(app).delete("/api/v1/listings/665000000000000000000101").expect(401);
    await request(app)
      .delete("/api/v1/listings/665000000000000000000101")
      .set("Authorization", "Bearer token-seeker")
      .expect(403);
  });

  it("returns only non-REMOVED listings belonging to the signed-in provider", async () => {
    const { app } = await createTestApp({ rooms: seedRooms, resolveSession });

    const res = await request(app)
      .get("/api/v1/me/listings")
      .set("Authorization", "Bearer token-provider-a")
      .expect(200);

    expect(res.body).toEqual({
      items: [
        {
          id: "665000000000000000000102",
          title: "Căn hộ mini Thủ Đức",
          address: "45 Võ Văn Ngân, Thủ Đức",
          price: 4_800_000,
          status: "RENTED",
        },
        {
          id: "665000000000000000000101",
          title: "Phòng trọ Quận 10 gần Bách Khoa",
          address: "123 Lý Thường Kiệt, Quận 10",
          price: 3_500_000,
          status: "AVAILABLE",
        },
      ],
    });
  });

  it("returns an empty items array when the provider has no active listings", async () => {
    const { app } = await createTestApp({ rooms: [], resolveSession });

    const res = await request(app)
      .get("/api/v1/me/listings")
      .set("Authorization", "Bearer token-provider-a")
      .expect(200);

    expect(res.body).toEqual({ items: [] });
  });

  it("removes a listing idempotently, rejects non-owners with 404, and excludes removed rooms from search", async () => {
    const { app } = await createTestApp({ rooms: seedRooms, resolveSession });
    const targetId = "665000000000000000000101";

    await request(app)
      .delete(`/api/v1/listings/${targetId}`)
      .set("Authorization", "Bearer token-provider-b")
      .expect(404);

    await request(app)
      .delete(`/api/v1/listings/${targetId}`)
      .set("Authorization", "Bearer token-provider-a")
      .expect(204);

    await request(app)
      .delete(`/api/v1/listings/${targetId}`)
      .set("Authorization", "Bearer token-provider-a")
      .expect(204);

    const listRes = await request(app)
      .get("/api/v1/me/listings")
      .set("Authorization", "Bearer token-provider-a")
      .expect(200);
    expect(listRes.body.items.map((item: { id: string }) => item.id)).toEqual([
      "665000000000000000000102",
    ]);

    const searchRes = await request(app)
      .post("/api/v1/searches")
      .send({ filters: { districts: ["Quận 10"] } })
      .expect(201);
    expect(searchRes.body.results).toEqual([]);
  });
});
