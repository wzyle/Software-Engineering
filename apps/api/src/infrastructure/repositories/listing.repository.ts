import type { Room } from "../../domain/room.js";
import type { PhotoReference } from "../../modules/listings/listing.schemas.js";

export const UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;

export interface ListingUpload extends PhotoReference {
  userId: string;
  createdAt: Date;
  expiresAt?: Date;
}

export interface ListingRepository {
  saveUpload(upload: ListingUpload): Promise<void>;
  /** Publishes only if every image reference still belongs to the provider. */
  publish(
    room: Omit<Room, "images"> & {
      providerId: string;
      images: Array<PhotoReference & { order: number }>;
    },
  ): Promise<boolean>;
  /**
   * Writes the `changed` fields of `room` to the provider's room and leaves the others as stored.
   * `added` lists the images that are not on the stored room yet: each must be a live upload of
   * that provider. Nothing changes when the result is not "updated".
   */
  update(
    room: Room & { providerId: string },
    changed: readonly (keyof Room)[],
    added: readonly PhotoReference[],
  ): Promise<"updated" | "not_found" | "invalid_images">;
}
