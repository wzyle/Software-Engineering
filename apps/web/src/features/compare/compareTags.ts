import { estimateCommute } from "@/lib/commute";
import type { Place, Room } from "@/types/room";

function isUniqueMinimum(value: number, all: readonly number[]): boolean {
  return all.filter((x) => x === value).length === 1 && Math.min(...all) === value;
}

/** Highlights ("Rẻ nhất", "Gần nhất") a room earns when it is the single best of the compared set. */
export function getHighlightTags(
  room: Room,
  rooms: readonly Room[],
  destination: Place | null,
): string[] {
  if (rooms.length < 2) return [];
  const tags: string[] = [];
  if (
    isUniqueMinimum(
      room.price,
      rooms.map((r) => r.price),
    )
  )
    tags.push("Rẻ nhất");
  if (destination) {
    const minutes = rooms.map((r) => estimateCommute(r, destination).moto.min);
    if (isUniqueMinimum(estimateCommute(room, destination).moto.min, minutes))
      tags.push("Gần nhất");
  }
  return tags;
}
