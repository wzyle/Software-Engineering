import { afterEach, expect, it, vi } from "vitest";
import { uploadListingPhoto } from "./listingApi";

afterEach(() => vi.unstubAllGlobals());

it("sends the photo as multipart under file with the provider token", async () => {
  const photo = { url: "https://example.test/photo.png", publicId: "sample" };
  const fetchStub = vi.fn<typeof fetch>().mockResolvedValue(Response.json(photo, { status: 201 }));
  vi.stubGlobal("fetch", fetchStub);
  const file = new File(["test-photo"], "room.png", { type: "image/png" });
  await expect(uploadListingPhoto(file, "fixture-token")).resolves.toEqual(photo);
  const [url, init] = fetchStub.mock.calls[0] ?? [];
  expect(url).toBe("/api/v1/uploads");
  expect(init?.method).toBe("POST");
  expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer fixture-token");
  expect(new Headers(init?.headers).has("Content-Type")).toBe(false);
  expect([...(init?.body as FormData).keys()]).toEqual(["file"]);
  expect((init?.body as FormData).get("file")).toEqual(file);
});
