import type { Place } from "@/types/room";

export const MAX_DESTINATIONS = 3;
export const DESTINATIONS_FULL_MESSAGE = `Tối đa ${MAX_DESTINATIONS} điểm đến. Hãy xóa một điểm trước khi thêm điểm mới.`;

export type Priority = 1 | 2 | 3;

export const PRIORITY_OPTIONS: ReadonlyArray<{ value: Priority; label: string }> = [
  { value: 3, label: "Ưu tiên cao" },
  { value: 2, label: "Ưu tiên vừa" },
  { value: 1, label: "Ưu tiên thấp" },
];

/** A place the user travels to, with how much it matters (3 is the highest). */
export interface TripDestination extends Place {
  priority: Priority;
}

export const toPriority = (value: unknown): Priority => (value === 2 || value === 3 ? value : 1);

export type AddResult =
  | { ok: true; list: TripDestination[] }
  | { ok: false; reason: "full" | "duplicate"; list: readonly TripDestination[] };

export function addDestination(
  list: readonly TripDestination[],
  place: Place,
  priority: Priority = 1,
): AddResult {
  if (list.some((item) => item.n === place.n)) return { ok: false, reason: "duplicate", list };
  if (list.length >= MAX_DESTINATIONS) return { ok: false, reason: "full", list };
  return { ok: true, list: [...list, { ...place, priority }] };
}

export const removeDestination = (list: readonly TripDestination[], name: string) =>
  list.filter((item) => item.n !== name);

export const setPriority = (list: readonly TripDestination[], name: string, priority: Priority) =>
  list.map((item) => (item.n === name ? { ...item, priority } : item));

export type DestinationChange =
  | { kind: "add"; place: Place }
  | { kind: "remove"; name: string }
  | { kind: "priority"; name: string; priority: Priority };

export function applyChange(
  list: readonly TripDestination[],
  change: DestinationChange,
): TripDestination[] {
  if (change.kind === "add") return [...addDestination(list, change.place).list];
  if (change.kind === "remove") return removeDestination(list, change.name);
  return setPriority(list, change.name, change.priority);
}

/**
 * The destinations to remember as the user's own choice after a change. Places that only came
 * from a query are not remembered until the user changes them.
 */
export function rememberChange(
  chosen: readonly TripDestination[],
  next: readonly TripDestination[],
  change: DestinationChange,
): TripDestination[] {
  if (change.kind === "remove") return removeDestination(chosen, change.name);
  const name = change.kind === "add" ? change.place.n : change.name;
  return next.filter((item) => item.n === name || chosen.some((own) => own.n === item.n));
}

export interface MergeResult {
  list: TripDestination[];
  /** Places from the query that were appended. */
  added: TripDestination[];
  /** Places from the query that did not fit. */
  skipped: Place[];
}

/**
 * Appends the places named in a query to the destinations in use. Existing ones are never replaced,
 * and a place the user removed for this query is not brought back.
 */
export function mergeFromQuery(
  current: readonly TripDestination[],
  mentioned: readonly Place[],
  dismissed: readonly string[],
): MergeResult {
  let list = [...current];
  const added: TripDestination[] = [];
  const skipped: Place[] = [];
  for (const place of mentioned) {
    if (dismissed.includes(place.n)) continue;
    const result = addDestination(list, place);
    if (result.ok) {
      list = result.list;
      added.push({ ...place, priority: 1 });
    } else if (result.reason === "full") skipped.push(place);
  }
  return { list, added, skipped };
}

export const destinationNames = (list: readonly TripDestination[]) =>
  list.map((item) => item.n).join(", ");

/** Changes whenever a destination or its priority changes. */
export const destinationKey = (list: readonly TripDestination[]) =>
  list.length ? list.map((item) => `${item.n}#${item.priority}`).join("|") : null;
