import { AppError } from "../../common/errors.js";
import { normalizeText } from "../../common/text.js";
import type { LatLng } from "../../domain/room.js";
import {
  UPLOAD_TTL_MS,
  type ListingRepository,
} from "../../infrastructure/repositories/listing.repository.js";
import { haversineKm } from "../commute/geo.js";
import { toRoomDetails } from "../rooms/room.mapper.js";
import type { PlaceService } from "../places/place.service.js";
import type { ValidatedListingInput } from "./listing.schemas.js";
import type { ListingPhotos } from "./listing-photos.js";

function streetLine(address: string): string {
  const [first = "", second = ""] = normalizeText(address).split(",");
  const line = /^\d+[\w/.-]*$/.test(first) ? `${first} ${second.trim()}` : first;
  return line.replace(/\bduong /, "");
}

export class ListingService {
  constructor(
    private readonly listings: ListingRepository,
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
}
