import type {
  ListingInput,
  ListingPatch,
  PhotoReference,
} from "../../../../api/src/modules/listings/listing.schemas";
import type { RoomDetailsDto } from "../../../../api/src/modules/rooms/room.mapper";
import { apiRequest } from "@/services/searchApi";

export interface OwnListing {
  room: RoomDetailsDto;
  images: PhotoReference[];
}

const listingPath = (roomId: string) => `/listings/${encodeURIComponent(roomId)}`;

export function uploadListingPhoto(file: File, accessToken: string) {
  const body = new FormData();
  body.set("file", file);
  return apiRequest<PhotoReference>("/uploads", "POST", body, undefined, accessToken, 45_000);
}

export const createListing = (input: ListingInput, accessToken: string) =>
  apiRequest<{ room: RoomDetailsDto }>("/listings", "POST", input, undefined, accessToken);

/** The owner's copy of a listing, with image references, used to fill the edit form. */
export const getOwnListing = (roomId: string, accessToken: string, signal?: AbortSignal) =>
  apiRequest<OwnListing>(`/me${listingPath(roomId)}`, "GET", undefined, signal, accessToken);

export const updateListing = (roomId: string, patch: ListingPatch, accessToken: string) =>
  apiRequest<{ room: RoomDetailsDto }>(listingPath(roomId), "PATCH", patch, undefined, accessToken);
