import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createFixtureResolver } from "../../test-utils/fixture-session.js";
import { createTestApp } from "../../test-utils/test-app.js";
import { MAX_PHOTO_BYTES } from "./listing.schemas.js";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==",
  "base64",
);
const location = { lat: 10.7716, lng: 106.7044 };
const input = {
  title: "  Phòng mới HM-48  ",
  address: "2 Hải Triều",
  district: "Quận 1",
  price: 3_200_000,
  area: 22.5,
  roomType: "PHONG_TRO",
  host: { name: "Bảo Thi", zalo: "https://zalo.me/0000000000" },
};

async function setup({ failUpload = false, geocode = true } = {}) {
  const photo = {
    publicId: "rooms/hm48",
    url: "https://res.cloudinary.com/test/image/upload/rooms/hm48.png",
  };
  const upload = vi.fn(async () => {
    if (failUpload) throw new Error("remote rejected image");
    return photo;
  });
  const search = vi.fn(async () =>
    geocode
      ? [
          {
            name: "2",
            address: "Hải Triều, Quận 1, TP. Hồ Chí Minh",
            ...location,
          },
        ]
      : [],
  );
  const { app, repositories } = await createTestApp({
    rooms: [],
    resolveSession: createFixtureResolver({
      provider: { userId: "owner", role: "LISTING_PROVIDER" },
      other: { userId: "other", role: "LISTING_PROVIDER" },
      seeker: { userId: "seeker", role: "ROOM_SEEKER" },
    }),
    clients: { openGeocoding: { search } },
    listingPhotos: { upload },
  });
  const uploadPhoto = (data = png, mime = "image/png") =>
    request(app)
      .post("/api/v1/uploads")
      .set("Authorization", "Bearer provider")
      .attach("file", data, { filename: "room.png", contentType: mime });
  const post = (body: object, token = "provider") =>
    request(app).post("/api/v1/listings").set("Authorization", `Bearer ${token}`).send(body);
  return { app, repositories, photo, upload, search, uploadPhoto, post };
}

describe("UC2.14 provider listing endpoints", () => {
  it("signs in through account auth, publishes, and shows the new room in that owner's listings", async () => {
    const photo = { publicId: "owner-room", url: "https://example.test/owner-room.png" };
    const { app } = await createTestApp({
      rooms: [],
      listingPhotos: { upload: async () => photo },
    });
    const register = (email: string, role: string) =>
      request(app)
        .post("/api/v1/auth/register")
        .send({
          email,
          role,
          fullName: "Local Test",
          password: "local-pass-48",
          passwordConfirmation: "local-pass-48",
        })
        .expect(201);
    const email = "hm48-provider@example.test";
    await register(email, "LISTING_PROVIDER");
    const account = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: "local-pass-48" })
      .expect(200);
    const providerToken = `Bearer ${account.body.accessToken}`;
    const other = await register("hm48-other@example.test", "LISTING_PROVIDER");
    const seeker = await register("hm48-seeker@example.test", "ROOM_SEEKER");

    await request(app)
      .post("/api/v1/uploads")
      .set("Authorization", providerToken)
      .attach("file", png, { filename: "room.png", contentType: "image/png" })
      .expect(201);
    await request(app)
      .post("/api/v1/listings")
      .set("Authorization", `Bearer ${seeker.body.accessToken}`)
      .send({ ...input, location, images: [photo] })
      .expect(403);
    const { body } = await request(app)
      .post("/api/v1/listings")
      .set("Authorization", providerToken)
      .send({ ...input, location, images: [photo] })
      .expect(201);
    await request(app)
      .get("/api/v1/me/listings")
      .set("Authorization", providerToken)
      .expect(200)
      .expect(({ body: result }) => {
        expect(result.items).toEqual([
          expect.objectContaining({ id: body.room.id, status: "AVAILABLE" }),
        ]);
      });
    await request(app)
      .get("/api/v1/me/listings")
      .set("Authorization", `Bearer ${other.body.accessToken}`)
      .expect(200, { items: [] });
    await request(app).post("/api/v1/auth/logout").set("Authorization", providerToken).expect(204);
    await request(app).get("/api/v1/me/listings").set("Authorization", providerToken).expect(401);
  });

  it("uploads a photo, geocodes an address and publishes an available room visible from room details", async () => {
    const { app, photo, repositories, search, uploadPhoto, post } = await setup();
    const receipt = await uploadPhoto().expect(201);
    expect(receipt.body).toEqual(photo);
    expect(await repositories.rooms.findAll()).toEqual([]);

    const created = await post({
      ...input,
      images: [receipt.body],
      rules: ["Không hút thuốc"],
      sourceUrl: "https://example.com/tin-dang/hm48",
      fees: { water: 0 },
      depositMonths: 1.5,
    }).expect(201);
    expect(search).toHaveBeenCalledWith("2 Hải Triều, Quận 1, TP. Hồ Chí Minh", 8);
    expect(created.body.room).toMatchObject({
      title: "Phòng mới HM-48",
      ...location,
      images: [photo.url],
      rules: ["Không hút thuốc"],
      amenities: [],
      status: "AVAILABLE",
      depositMonths: 1.5,
      fees: { electricity: null, water: 0, parking: null },
      host: { name: "Bảo Thi", phone: null, zalo: input.host.zalo },
      source: { name: "Homie", url: "https://example.com/tin-dang/hm48" },
    });
    expect(created.body.room).not.toHaveProperty("providerId");
    expect(created.body.room).not.toHaveProperty("trustScore");
    const id = created.body.room.id as string;
    expect(await repositories.rooms.findById(id)).toMatchObject({
      providerId: "owner",
      images: [{ ...photo, order: 0 }],
    });
    const detail = await request(app).get(`/api/v1/rooms/${id}`).expect(200);
    expect(detail.body.room).toEqual(created.body.room);
    const searchResponse = await request(app)
      .post("/api/v1/searches")
      .send({ budget: 4_000_000 })
      .expect(201);
    expect(searchResponse.body.results).toEqual(
      expect.arrayContaining([expect.objectContaining({ room: expect.objectContaining({ id }) })]),
    );
  });

  it("returns 422 when geocoding fails and accepts a manual pin when retried", async () => {
    const { photo, repositories, search, uploadPhoto, post } = await setup({ geocode: false });
    await uploadPhoto().expect(201);
    await post({ ...input, images: [photo] })
      .expect(422)
      .expect(({ body }) => expect(body.error.code).toBe("LOCATION_UNRESOLVED"));
    expect(await repositories.rooms.findAll()).toEqual([]);
    await post({ ...input, images: [photo], location }).expect(201);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("rejects a missing token or the wrong role for uploads and publishing", async () => {
    const { app, upload, post, photo } = await setup();
    await request(app).post("/api/v1/uploads").attach("file", png, "image.png").expect(401);
    await request(app)
      .post("/api/v1/uploads")
      .set("Authorization", "Bearer seeker")
      .attach("file", png, "image.png")
      .expect(403);
    await post({ ...input, images: [photo] }, "missing").expect(401);
    await post({ ...input, images: [photo] }, "seeker").expect(403);
    expect(upload).not.toHaveBeenCalled();
  });

  it.each([
    { title: " " },
    { area: 0 },
    { price: "3200000" },
    { roomType: "INVALID" },
    { location: { lat: 91, lng: 106 } },
    { host: { name: "Bảo Thi" } },
    { providerId: "other" },
    { trustScore: 1000 },
    { fees: { water: -1 } },
    { images: [] },
  ])("rejects invalid listing values %j without writing a room", async (invalid) => {
    const { photo, repositories, post } = await setup();
    await post({ ...input, images: [photo], location, ...invalid }).expect(400);
    expect(await repositories.rooms.findAll()).toEqual([]);
  });

  it("rejects somebody else's upload, a changed URL, duplicate IDs and expired uploads", async () => {
    const { photo, repositories, uploadPhoto, post } = await setup();
    await uploadPhoto().expect(201);
    await post({ ...input, images: [photo], location }, "other").expect(400);
    await post({
      ...input,
      images: [{ ...photo, url: "https://bad.example/room.jpg" }],
      location,
    }).expect(400);
    await post({ ...input, images: [photo, photo], location }).expect(400);

    const expired = { publicId: "expired", url: photo.url };
    await repositories.listings.saveUpload({
      ...expired,
      userId: "owner",
      createdAt: new Date(0),
      expiresAt: new Date(1),
    });
    await post({ ...input, images: [expired], location }).expect(400);
    expect(await repositories.rooms.findAll()).toEqual([]);
  });

  it("accepts exactly 5 MiB and rejects one byte more before calling Cloudinary", async () => {
    const { upload, uploadPhoto } = await setup();
    const exact = Buffer.alloc(MAX_PHOTO_BYTES);
    png.copy(exact);
    await uploadPhoto(exact).expect(201);
    await uploadPhoto(Buffer.concat([exact, Buffer.from([0])]))
      .expect(413)
      .expect(({ body }) => expect(body.error.code).toBe("UPLOAD_TOO_LARGE"));
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("rejects unsupported content, a MIME mismatch and the wrong number of files", async () => {
    const { app, upload, uploadPhoto } = await setup();
    await uploadPhoto(Buffer.from("not a PNG")).expect(415);
    await uploadPhoto(png, "image/jpeg").expect(415);
    await request(app)
      .post("/api/v1/uploads")
      .set("Authorization", "Bearer provider")
      .send({})
      .expect(400);
    await request(app)
      .post("/api/v1/uploads")
      .set("Authorization", "Bearer provider")
      .attach("file", png, "a.png")
      .attach("file", png, "b.png")
      .expect(400);
    expect(upload).not.toHaveBeenCalled();
  });

  it("maps a remote upload error to 500 without leaving a publishable image or room", async () => {
    const { photo, repositories, uploadPhoto, post } = await setup({ failUpload: true });
    await uploadPhoto()
      .expect(500)
      .expect(({ body }) => expect(body.error.code).toBe("INTERNAL_ERROR"));
    await post({ ...input, location, images: [photo] }).expect(400);
    expect(await repositories.rooms.findAll()).toEqual([]);
  });
});
