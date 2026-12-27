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
   * Replaces the provider's room. `added` lists the images that are not on the stored room yet:
   * each must be a live upload of that provider. Nothing changes when the result is not "updated".
   */
  replace(
    room: Room & { providerId: string },
    added: readonly PhotoReference[],
  ): Promise<"updated" | "not_found" | "invalid_images">;
}
