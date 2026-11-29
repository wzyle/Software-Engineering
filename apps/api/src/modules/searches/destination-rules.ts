import { AppError } from "../../common/errors.js";
import type { Destination } from "../../domain/search.js";

export const MAX_DESTINATIONS = 3;

/** Bounding box of Ho Chi Minh City. */
export const HCM_BOUNDS = { minLat: 10.35, maxLat: 11.2, minLng: 106.35, maxLng: 107.05 } as const;

/**
 * The former city (before the 2025 merger), without Bình Dương and Bà Rịa - Vũng Tàu. The bounding
 * box reaches too far north-east, so that corner is cut along an approximation of the old border:
 * the Sài Gòn river beside Củ Chi, then the north edge of District 12 and Thủ Đức, then the Đồng
 * Nai river. These are [lat, lng] points; a point north or east of this line is outside.
 */
const NORTH_EAST_BORDER: ReadonlyArray<readonly [number, number]> = [
  [HCM_BOUNDS.maxLat, 106.5],
  [11.12, 106.53],
  [11.05, 106.6],
  [10.99, 106.635],
  [10.95, 106.66],
  [10.9, 106.68],
  [10.865, 106.7],
  [10.865, 106.74],
  [10.89, 106.77],
  [10.89, 106.8],
  [10.9, 106.84],
  [10.87, 106.86],
  [10.82, 106.88],
  [10.76, 106.88],
  [10.65, HCM_BOUNDS.maxLng],
];

/** The kept area: along the border line, then round the south and west sides of the box. */
const HCM_AREA: ReadonlyArray<readonly [number, number]> = [
  ...NORTH_EAST_BORDER,
  [HCM_BOUNDS.minLat, HCM_BOUNDS.maxLng],
  [HCM_BOUNDS.minLat, HCM_BOUNDS.minLng],
  [HCM_BOUNDS.maxLat, HCM_BOUNDS.minLng],
];

/** Ray casting: a ray from the point crosses the outline an odd number of times when inside. */
function insideOutline(lat: number, lng: number): boolean {
  let inside = false;
  HCM_AREA.forEach(([lat1, lng1], i) => {
    const [lat2, lng2] = HCM_AREA[(i + 1) % HCM_AREA.length] as readonly [number, number];
    if (lat1 > lat !== lat2 > lat && lng < lng1 + ((lat - lat1) / (lat2 - lat1)) * (lng2 - lng1)) {
      inside = !inside;
    }
  });
  return inside;
}

export function isInsideHcm(point: { lat: number; lng: number }): boolean {
  return (
    point.lat >= HCM_BOUNDS.minLat &&
    point.lat <= HCM_BOUNDS.maxLat &&
    point.lng >= HCM_BOUNDS.minLng &&
    point.lng <= HCM_BOUNDS.maxLng &&
    insideOutline(point.lat, point.lng)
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
