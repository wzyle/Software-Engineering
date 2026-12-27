import type {
  ListingInput,
  PhotoReference,
} from "../../../../api/src/modules/listings/listing.schemas";
import type { RoomDetailsDto } from "../../../../api/src/modules/rooms/room.mapper";
import { apiRequest } from "@/services/searchApi";

export function uploadListingPhoto(file: File, accessToken: string) {
  const body = new FormData();
  body.set("file", file);
  return apiRequest<PhotoReference>("/uploads", "POST", body, undefined, accessToken, 45_000);
}

export const createListing = (input: ListingInput, accessToken: string) =>
  apiRequest<{ room: RoomDetailsDto }>("/listings", "POST", input, undefined, accessToken);
