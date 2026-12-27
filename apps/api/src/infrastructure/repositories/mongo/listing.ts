import type { Models } from "../../db/schemas.js";
import type { PhotoReference } from "../../../modules/listings/listing.schemas.js";
import type { ListingRepository, ListingUpload } from "../listing.repository.js";
import { roomToDoc } from "./mappers.js";

function liveUploads(userId: string, images: readonly PhotoReference[], at: Date) {
  return {
    userId,
    $and: [
      { $or: images.map(({ publicId, url }) => ({ publicId, url })) },
      { $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: at } }] },
    ],
  };
}

export class MongoListingRepository implements ListingRepository {
  constructor(private readonly models: Pick<Models, "rooms" | "uploads">) {}

  async saveUpload(upload: ListingUpload): Promise<void> {
    await this.models.uploads.create(upload);
  }

  async publish(room: Parameters<ListingRepository["publish"]>[0]): Promise<boolean> {
    const { uploads, rooms } = this.models;
    return rooms.db.transaction(async (session) => {
      const candidates = liveUploads(room.providerId, room.images, room.createdAt);
      const count = await uploads.countDocuments(candidates).session(session);
      if (count !== room.images.length) return false;
      await uploads.updateMany(candidates, { $unset: { expiresAt: 1 } }, { session });
      await rooms.create([roomToDoc(room)], { session });
      return true;
    });
  }
}
