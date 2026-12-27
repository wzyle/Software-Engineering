import type { PhotoReference } from "../../../modules/listings/listing.schemas.js";
import type { ListingRepository, ListingUpload } from "../listing.repository.js";
import type { MemoryRoomRepository } from "./memory-room.repository.js";

export class MemoryListingRepository implements ListingRepository {
  private readonly uploads = new Map<string, ListingUpload>();

  constructor(private readonly rooms: MemoryRoomRepository) {}

  async saveUpload(upload: ListingUpload): Promise<void> {
    for (const [id, pending] of this.uploads) {
      if (pending.expiresAt && pending.expiresAt <= upload.createdAt) this.uploads.delete(id);
    }
    if (this.uploads.has(upload.publicId)) throw new Error("Upload public ID already exists");
    this.uploads.set(upload.publicId, upload);
  }

  private owned(images: readonly PhotoReference[], providerId: string, at: Date) {
    return images.map(({ publicId, url }) => {
      const upload = this.uploads.get(publicId);
      return upload?.userId === providerId &&
        upload.url === url &&
        (!upload.expiresAt || upload.expiresAt > at)
        ? upload
        : null;
    });
  }

  async publish(room: Parameters<ListingRepository["publish"]>[0]): Promise<boolean> {
    const uploads = this.owned(room.images, room.providerId, room.createdAt);
    if (uploads.some((upload) => !upload)) return false;
    this.rooms.insert(room);
    for (const upload of uploads) {
      if (upload) delete upload.expiresAt;
    }
    return true;
  }
}
