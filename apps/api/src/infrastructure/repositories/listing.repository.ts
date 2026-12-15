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
}
