import { describe, expect, it, vi } from "vitest";
import type { FetchFn } from "../../common/http.js";
import { CloudinaryListingPhotos } from "./listing-photos.js";

const config = { cloudName: "fixture", apiKey: "test-key", apiSecret: "test-secret" };

describe("Cloudinary listing photo client", () => {
  it("sends server-authenticated image form data and returns the two contract fields", async () => {
    const fetchImage = vi.fn<FetchFn>().mockResolvedValue(
      Response.json({
        public_id: "rooms/example",
        secure_url: "https://res.cloudinary.com/fixture/image/upload/rooms/example.png",
      }),
    );
    const client = new CloudinaryListingPhotos(config, fetchImage);
    const photo = await client.upload(Buffer.from([1, 2, 3]), "image/png");
    expect(photo).toEqual({
      publicId: "rooms/example",
      url: "https://res.cloudinary.com/fixture/image/upload/rooms/example.png",
    });
    const [url, init] = fetchImage.mock.calls[0] ?? [];
    expect(url).toBe("https://api.cloudinary.com/v1_1/fixture/image/upload");
    expect(init).toMatchObject({
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from("test-key:test-secret").toString("base64") },
      redirect: "error",
    });
    const file = (init?.body as FormData).get("file") as File;
    expect(file.type).toBe("image/png");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("rejects remote errors and invalid results before writing an upload reference", async () => {
    const fetchImage = vi
      .fn<FetchFn>()
      .mockResolvedValueOnce(new Response("bad", { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({ public_id: "x", secure_url: "http://insecure.example" }),
      );
    const client = new CloudinaryListingPhotos(config, fetchImage);
    await expect(client.upload(Buffer.alloc(1), "image/png")).rejects.toThrow(
      "cloudinary: HTTP 503",
    );
    await expect(client.upload(Buffer.alloc(1), "image/png")).rejects.toThrow(
      "unexpected upload response",
    );
  });
});
