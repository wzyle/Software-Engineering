import { normalizeText } from "../../common/text.js";
import type { Room } from "../../domain/room.js";
import type { ParsedQuery } from "../../domain/search.js";

/**
 * Hard filters taken from the parsed query: any of the districts, all of the amenities, the room type.
 * The budget is not applied here because it decides results versus near matches.
 */
export function matchesParsedQuery(room: Room, parsed: ParsedQuery): boolean {
  if (parsed.district.length > 0) {
    const district = normalizeText(room.district);
    if (!parsed.district.some((wanted) => normalizeText(wanted) === district)) return false;
  }
  if (!parsed.amenities.every((amenity) => room.amenities.includes(amenity))) return false;
  if (parsed.roomType !== null && room.roomType !== parsed.roomType) return false;
  return true;
}
