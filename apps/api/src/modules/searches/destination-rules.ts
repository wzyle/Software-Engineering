import { AppError } from "../../common/errors.js";
import type { Destination } from "../../domain/search.js";

export const MAX_DESTINATIONS = 3;

/** Bounding box of Ho Chi Minh City. */
export const HCM_BOUNDS = { minLat: 10.35, maxLat: 11.2, minLng: 106.35, maxLng: 107.05 } as const;

export function isInsideHcm(point: { lat: number; lng: number }): boolean {
  return (
    point.lat >= HCM_BOUNDS.minLat &&
    point.lat <= HCM_BOUNDS.maxLat &&
    point.lng >= HCM_BOUNDS.minLng &&
    point.lng <= HCM_BOUNDS.maxLng
  );
}

/** Business rules that make a well-formed destination list unprocessable (422). */
export function assertValidDestinations(destinations: readonly Destination[]): void {
  if (destinations.length > MAX_DESTINATIONS) {
    throw AppError.unprocessable(`At most ${MAX_DESTINATIONS} destinations are allowed`);
  }
  const outside = destinations.find((destination) => !isInsideHcm(destination));
  if (outside) {
    throw AppError.unprocessable(`Destination "${outside.name}" is outside Ho Chi Minh City`);
  }
}
