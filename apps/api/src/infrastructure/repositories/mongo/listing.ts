import type { Models } from "../../db/schemas.js";
import type { PhotoReference } from "../../../modules/listings/listing.schemas.js";
import type { ListingRepository, ListingUpload } from "../listing.repository.js";
import { isObjectId, roomToDoc } from "./mappers.js";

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

  async update(
    room: Parameters<ListingRepository["update"]>[0],
    changed: Parameters<ListingRepository["update"]>[1],
    added: readonly PhotoReference[],
  ): ReturnType<ListingRepository["update"]> {
    if (!isObjectId(room.id)) return "not_found";
    const { uploads, rooms } = this.models;
    return rooms.db.transaction(async (session) => {
      const doc = roomToDoc(room);
      const { _id } = doc;
      const fields = Object.fromEntries(changed.map((key) => [key, doc[key as keyof typeof doc]]));
      const owner = { _id, providerId: room.providerId, status: { $ne: "REMOVED" } };
      if (!(await rooms.exists(owner).session(session))) return "not_found" as const;
      if (added.length > 0) {
        const candidates = liveUploads(room.providerId, added, room.updatedAt);
        const count = await uploads.countDocuments(candidates).session(session);
        if (count !== added.length) return "invalid_images" as const;
        await uploads.updateMany(candidates, { $unset: { expiresAt: 1 } }, { session });
      }
      await rooms.updateOne(owner, { $set: fields }, { session });
      return "updated" as const;
    });
  }
}
