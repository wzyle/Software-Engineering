import { AppError } from "../../common/errors.js";
import { normalizeText } from "../../common/text.js";
import type { LatLng, Room } from "../../domain/room.js";
import {
  UPLOAD_TTL_MS,
  type ListingRepository,
} from "../../infrastructure/repositories/listing.repository.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import { haversineKm } from "../commute/geo.js";
import { toRoomDetails } from "../rooms/room.mapper.js";
import type { PlaceService } from "../places/place.service.js";
import type {
  PhotoReference,
  ValidatedListingInput,
  ValidatedListingPatch,
} from "./listing.schemas.js";
import type { ListingPhotos } from "./listing-photos.js";

function streetLine(address: string): string {
  const [first = "", second = ""] = normalizeText(address).split(",");
  const line = /^\d+[\w/.-]*$/.test(first) ? `${first} ${second.trim()}` : first;
  return line.replace(/\bduong /, "");
}

/** Validated PATCH body: only the keys the client sent. */
export type ListingChanges = ValidatedListingPatch;

const notFound = () => new AppError(404, "NOT_FOUND", "Listing not found.");

export class ListingService {
  constructor(
    private readonly listings: ListingRepository,
    private readonly rooms: Pick<RoomRepository, "findById">,
    private readonly places: Pick<PlaceService, "suggestForListing">,
    private readonly photos: ListingPhotos | undefined,
    private readonly newId: () => string,
    private readonly now: () => Date,
  ) {}

  private async locate(address: string, district: string): Promise<LatLng> {
    const street = streetLine(address);
    const matches = /^\d/.test(street)
      ? (
          await this.places.suggestForListing([address, district, "TP. Hồ Chí Minh"].join(", "))
        ).filter((place) =>
          [place.address, place.name, `${place.name} ${place.address}`].some(
            (candidate) => streetLine(candidate) === street,
          ),
        )
      : [];
    const match = matches[0];
    if (!match || matches.some((candidate) => haversineKm(candidate, match) > 0.03)) {
      throw new AppError(
        422,
        "LOCATION_UNRESOLVED",
        "Check the address or confirm a pin on the map.",
      );
    }
    return { lat: match.lat, lng: match.lng };
  }

  async upload(userId: string, file: Buffer, mime: string) {
    if (!this.photos) throw new AppError(500, "INTERNAL_ERROR", "Image upload is unavailable.");
    const photo = await this.photos.upload(file, mime);
    const createdAt = this.now();
    await this.listings.saveUpload({
      ...photo,
      userId,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + UPLOAD_TTL_MS),
    });
    return photo;
  }

  async create(input: ValidatedListingInput, providerId: string) {
    const location = input.location ?? (await this.locate(input.address, input.district));
    const date = this.now();
    const { sourceUrl = "", ...fields } = input;
    const room = {
      ...fields,
      id: this.newId(),
      providerId,
      location,
      images: input.images.map((photo, order) => ({ ...photo, order })),
      status: "AVAILABLE" as const,
      noiseScore: 5,
      trafficScore: 5,
      source: { name: "Homie", url: sourceUrl },
      trustScore: 100,
      createdAt: date,
      updatedAt: date,
    };
    if (!(await this.listings.publish(room))) {
      throw AppError.validation("One or more image references are missing, expired or invalid.");
    }
    return toRoomDetails(room);
  }

  private async ownRoom(roomId: string, providerId: string) {
    const room = await this.rooms.findById(roomId);
    if (!room || room.providerId !== providerId || room.status === "REMOVED") throw notFound();
    return room as Room & { providerId: string };
  }

  /** The owner's view used to fill the edit form: details plus the stored image references. */
  async getOwn(roomId: string, providerId: string) {
    const room = await this.ownRoom(roomId, providerId);
    const images: PhotoReference[] = [...room.images]
      .sort((a, b) => a.order - b.order)
      .map(({ url, publicId }) => ({ url, publicId: publicId ?? url }));
    return { room: toRoomDetails(room), images };
  }

  async update(roomId: string, providerId: string, changes: ListingChanges) {
    const room = await this.ownRoom(roomId, providerId);
    const moved =
      (changes.address !== undefined && changes.address !== room.address) ||
      (changes.district !== undefined && changes.district !== room.district);
    // A null pin asks for the position of the address again.
    const relocate = changes.location === null || (moved && !changes.location);
    const location = relocate
      ? await this.locate(changes.address ?? room.address, changes.district ?? room.district)
      : (changes.location ?? room.location);

    const kept = new Map(room.images.map((image) => [image.publicId ?? image.url, image]));
    const images = changes.images?.map((photo, order) => ({ ...photo, order }));
    const added = (changes.images ?? []).filter(
      ({ publicId, url }) => kept.get(publicId)?.url !== url,
    );
    // Images and location are resolved above. Every other sent field overwrites the stored one.
    const fields = Object.fromEntries(
      Object.entries(changes).filter(
        ([key]) => !["images", "location", "sourceUrl", "fees"].includes(key),
      ),
    ) as Omit<ListingChanges, "images" | "location" | "sourceUrl" | "fees">;
    const updates = {
      ...fields,
      ...(changes.fees && { fees: { ...room.fees, ...changes.fees } }),
      ...((relocate || changes.location) && { location }),
      ...(changes.sourceUrl !== undefined && {
        source: { ...room.source, url: changes.sourceUrl ?? "" },
      }),
      ...(images && { images }),
      updatedAt: this.now(),
    };
    const next = { ...room, ...updates };
    // Write only what changed: a report or a status change may land while this request runs.
    const result = await this.listings.update(next, Object.keys(updates) as (keyof Room)[], added);
    if (result === "not_found") throw notFound();
    if (result === "invalid_images")
      throw AppError.validation("One or more image references are missing, expired or invalid.");
    return toRoomDetails(next);
  }
}
