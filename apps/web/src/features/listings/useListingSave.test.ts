// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiError";
import { uploadListingPhoto } from "./listingApi";
import type { ListingFields, ListingPhoto } from "./listingDraft";
import { useListingSave, type ListingSession } from "./useListingSave";

vi.mock("./listingApi", () => ({ uploadListingPhoto: vi.fn() }));

const upload = vi.mocked(uploadListingPhoto);
const provider: ListingSession = { accessToken: "token-1", user: { role: "LISTING_PROVIDER" } };
const fields = { title: "Phòng cạnh công viên" } as ListingFields;
const stored: ListingPhoto = { url: "https://example.test/old.png", publicId: "old" };
const newPhoto = (): ListingPhoto => ({ file: new File(["x"], "room.png", { type: "image/png" }) });
const HOUR = 60 * 60 * 1000;

function setup(options: Partial<Parameters<typeof useListingSave>[0]> = {}) {
  const send = vi.fn().mockResolvedValue(undefined);
  const onSignInRequired = vi.fn();
  const props = { session: provider, onSignInRequired, action: "đăng tin", send, ...options };
  const { result } = renderHook(() => useListingSave(props));
  const save = (photos: ListingPhoto[]) => act(() => result.current.save(fields, photos));
  return { result, send, onSignInRequired, save };
}

beforeEach(() => {
  upload.mockReset().mockResolvedValue({ url: "https://example.test/new.png", publicId: "new" });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useListingSave - normal", () => {
  it("keeps stored photos, uploads new ones and sends them in the same order", async () => {
    const { result, send, save } = setup();
    await save([stored, newPhoto()]);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      fields,
      [stored, { url: "https://example.test/new.png", publicId: "new" }],
      "token-1",
    );
    expect(result.current.error).toBe("");
  });

  it("uses the address of an older photo that has no public id", async () => {
    const { send, save } = setup();
    await save([{ url: "https://example.test/seed.png" }]);
    expect(send.mock.calls[0]?.[1]).toEqual([
      { url: "https://example.test/seed.png", publicId: "https://example.test/seed.png" },
    ]);
  });
});

describe("useListingSave - boundary", () => {
  it.each([
    ["just under 23 hours", 23 * HOUR - 1, 1],
    ["exactly 23 hours", 23 * HOUR, 2],
  ])("after %s the photo has been uploaded %i time(s)", async (_name, wait, uploads) => {
    vi.useFakeTimers();
    const { save } = setup();
    const photo = newPhoto();
    await save([photo]);
    vi.setSystemTime(Date.now() + (wait as number));
    await save([photo]);
    expect(upload).toHaveBeenCalledTimes(uploads as number);
  });

  it("sends an empty photo list without uploading", async () => {
    const { send, save } = setup();
    await save([]);
    expect(upload).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith(fields, [], "token-1");
  });
});

describe("useListingSave - errors", () => {
  it("asks a guest to sign in and uploads nothing", async () => {
    const { result, send, onSignInRequired, save } = setup({ session: null });
    await save([newPhoto()]);
    expect(onSignInRequired).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBe("Vui lòng đăng nhập bằng tài khoản chủ trọ để đăng tin.");
    expect(upload).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses a room seeker", async () => {
    const session: ListingSession = { accessToken: "t", user: { role: "ROOM_SEEKER" } };
    const { result, send, save } = setup({ session });
    await save([stored]);
    expect(result.current.error).toBe("Chỉ tài khoản chủ trọ mới có thể đăng tin.");
    expect(send).not.toHaveBeenCalled();
  });

  it("reports an expired session with the token that expired", async () => {
    const onSessionExpired = vi.fn();
    const { result, onSignInRequired, save } = setup({
      onSessionExpired,
      send: vi.fn().mockRejectedValue(new ApiError(401)),
    });
    await save([stored]);
    expect(onSessionExpired).toHaveBeenCalledWith("token-1");
    expect(onSignInRequired).not.toHaveBeenCalled();
    expect(result.current.error).toContain("Phiên đăng nhập đã hết hạn");
  });

  it("opens the sign-in form for an expired session when no other handler exists", async () => {
    const { onSignInRequired, save } = setup({
      send: vi.fn().mockRejectedValue(new ApiError(401)),
    });
    await save([stored]);
    expect(onSignInRequired).toHaveBeenCalledTimes(1);
  });

  it("asks for a pin instead of showing an error when the address has no location", async () => {
    const { result, save } = setup({
      send: vi.fn().mockRejectedValue(new ApiError(422, "LOCATION_UNRESOLVED")),
    });
    await save([stored]);
    expect(result.current.needsPin).toBe(true);
    expect(result.current.error).toBe("");
  });

  it.each([
    [413, "UPLOAD_TOO_LARGE"],
    [415, "UNSUPPORTED_MEDIA_TYPE"],
    [400, "VALIDATION_ERROR"],
  ])("explains the photo limits when the upload answers %i %s", async (status, code) => {
    upload.mockRejectedValue(new ApiError(status, code));
    const { result, send, save } = setup();
    await save([newPhoto()]);
    expect(result.current.error).toContain("tối đa 5 MiB mỗi ảnh");
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    [403, "Chỉ tài khoản chủ trọ mới có thể đăng tin."],
    [404, "Tin này không còn tồn tại hoặc đã được gỡ."],
    [500, "Chưa đăng tin được. Bạn có thể thử lại."],
  ])("explains a %i answer when the listing is sent", async (status, message) => {
    const { result, save } = setup({ send: vi.fn().mockRejectedValue(new ApiError(status)) });
    await save([stored]);
    expect(result.current.error).toBe(message);
  });

  it("uploads the photo again after the server refused the listing", async () => {
    const send = vi.fn().mockRejectedValueOnce(new ApiError(400)).mockResolvedValue(undefined);
    const { result, save } = setup({ send });
    const photo = newPhoto();
    await save([photo]);
    expect(result.current.error).toBe("Kiểm tra thông tin và ảnh đã chọn rồi thử lại.");
    await save([photo]);
    expect(upload).toHaveBeenCalledTimes(2);
    expect(result.current.error).toBe("");
  });

  it("offers a retry after a network failure during the upload", async () => {
    upload.mockRejectedValue(new TypeError("Failed to fetch"));
    const { result, save } = setup();
    await save([newPhoto()]);
    expect(result.current.error).toBe("Chưa tải được ảnh. Bạn có thể thử lại.");
  });
});
