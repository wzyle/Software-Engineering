import { useRef, useState } from "react";
import type { PhotoReference } from "../../../../api/src/modules/listings/listing.schemas";
import { ApiError } from "@/lib/apiError";
import { uploadListingPhoto } from "./listingApi";
import type { ListingFields, ListingPhoto } from "./listingDraft";

export type ListingSession = {
  accessToken: string;
  /** id is used to keep one unsent draft per account. */
  user: { id?: string; role: "ROOM_SEEKER" | "LISTING_PROVIDER" };
};

interface Options {
  session?: ListingSession | null;
  onSignInRequired?: () => void;
  onSessionExpired?: (token: string) => void;
  /** Sends the listing once every photo has an upload reference. */
  send: (fields: ListingFields, images: PhotoReference[], token: string) => Promise<void>;
  /** "đăng tin" or "lưu thay đổi", used in messages. */
  action: string;
}

// Pending uploads expire after 24 hours on the server. Reuse them a little less long.
const REUSE_UPLOAD_MS = 23 * 60 * 60 * 1000;

/**
 * Uploads new photos, then sends the listing. Shared by the submit and edit pages so both
 * handle a lost session, a missing pin and failed uploads the same way.
 */
export function useListingSave({
  session,
  onSignInRequired,
  onSessionExpired,
  send,
  action,
}: Options) {
  const [error, setError] = useState("");
  const [needsPin, setNeedsPin] = useState(false);
  const uploads = useRef(
    new WeakMap<File, { token: string; photo: PhotoReference; created: number }>(),
  );

  async function save(fields: ListingFields, photos: ListingPhoto[]) {
    setError("");
    setNeedsPin(false);
    if (!session) {
      setError(`Vui lòng đăng nhập bằng tài khoản chủ trọ để ${action}.`);
      onSignInRequired?.();
      return;
    }
    if (session.user.role !== "LISTING_PROVIDER") {
      setError(`Chỉ tài khoản chủ trọ mới có thể ${action}.`);
      return;
    }

    const token = session.accessToken;
    let uploading = true;
    try {
      const images: PhotoReference[] = [];
      for (const image of photos) {
        if (!("file" in image)) {
          images.push({ url: image.url, publicId: image.publicId ?? image.url });
          continue;
        }
        const { file } = image;
        const cached = uploads.current.get(file);
        if (cached?.token === token && Date.now() - cached.created < REUSE_UPLOAD_MS) {
          images.push(cached.photo);
          continue;
        }
        const photo = await uploadListingPhoto(file, token);
        uploads.current.set(file, { token, photo, created: Date.now() });
        images.push(photo);
      }
      uploading = false;
      await send(fields, images, token);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
          if (onSessionExpired) onSessionExpired(token);
          else onSignInRequired?.();
          return;
        }
        if (err.status === 403) {
          setError(`Chỉ tài khoản chủ trọ mới có thể ${action}.`);
          return;
        }
        if (err.code === "LOCATION_UNRESOLVED") {
          setNeedsPin(true);
          return;
        }
        if (
          err.code === "UPLOAD_TOO_LARGE" ||
          err.code === "UNSUPPORTED_MEDIA_TYPE" ||
          (uploading && err.status === 400)
        ) {
          setError("Kiểm tra ảnh JPG, PNG hoặc WebP, tối đa 5 MiB mỗi ảnh.");
          return;
        }
        if (!uploading && err.status === 404) {
          setError("Tin này không còn tồn tại hoặc đã được gỡ.");
          return;
        }
        if (!uploading && err.status === 400) {
          uploads.current = new WeakMap();
          setError("Kiểm tra thông tin và ảnh đã chọn rồi thử lại.");
          return;
        }
      }
      setError(
        uploading
          ? "Chưa tải được ảnh. Bạn có thể thử lại."
          : `Chưa ${action} được. Bạn có thể thử lại.`,
      );
    }
  }

  return { error, needsPin, save };
}
