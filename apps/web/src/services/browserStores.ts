import { isRoomId, roomId } from "@/lib/roomId";
import { createPersistentStore } from "@/lib/createStore";
import { MAX_DESTINATIONS, toPriority, type TripDestination } from "@/lib/destinations";
import { CRITERIA, DEFAULT_PREFERENCES, IMPORTANCE_LEVELS } from "@/lib/scoring";
import type { AppliedPreferences, ImportanceLevel, Preferences } from "@/types/preferences";

export const MAX_COMPARE_ROOMS = 4;

export const lastSearchStore = createPersistentStore<string | null>({
  storage: () => sessionStorage,
  key: "homie-search-id",
  initial: null,
  parse: (value) => (typeof value === "string" && isRoomId(value) ? value : null),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isImportance(value: unknown): value is ImportanceLevel {
  return IMPORTANCE_LEVELS.some((level) => level === value);
}

function parsePreferences(raw: unknown): Preferences | null {
  if (!isRecord(raw)) return null;
  const budget = typeof raw.budget === "number" && raw.budget > 0 ? raw.budget : null;
  const importance = { ...DEFAULT_PREFERENCES.importance };
  if (isRecord(raw.importance)) {
    for (const { key } of CRITERIA) {
      const level = raw.importance[key];
      if (isImportance(level)) importance[key] = level;
    }
  }
  return { budget, budgetEdited: raw.budgetEdited === true, importance };
}

function parseDestination(raw: unknown): TripDestination | null {
  if (!isRecord(raw)) return null;
  const { n, a, lat, lng, priority } = raw;
  if (typeof n !== "string" || !n || typeof a !== "string") return null;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  return { n, a, lat, lng, priority: toPriority(priority) };
}

/** Destinations the user chose, at most 3 (localStorage, shared across pages and tabs). */
export const destinationsStore = createPersistentStore<readonly TripDestination[]>({
  storage: () => localStorage,
  key: "homie-dests",
  initial: [],
  parse: (raw) =>
    Array.isArray(raw)
      ? raw.flatMap((item) => parseDestination(item) ?? []).slice(0, MAX_DESTINATIONS)
      : null,
});

/** Room ids selected for comparison (localStorage). */
export const compareStore = createPersistentStore<readonly string[]>({
  storage: () => localStorage,
  key: "homie-cmp-ids",
  initial: [],
  parse: (raw) =>
    Array.isArray(raw)
      ? [
          ...new Set(
            raw
              .flatMap((id: unknown) =>
                typeof id === "number" || typeof id === "string" ? [roomId(id)] : [],
              )
              .filter(isRoomId),
          ),
        ].slice(0, MAX_COMPARE_ROOMS)
      : null,
});

/** Priority criteria being edited (sessionStorage). */
export const preferencesStore = createPersistentStore<Preferences>({
  storage: () => sessionStorage,
  key: "homie-prefs",
  initial: DEFAULT_PREFERENCES,
  parse: parsePreferences,
});

/** Snapshot of the criteria the last analysis ran with (sessionStorage). */
export const appliedStore = createPersistentStore<AppliedPreferences | null>({
  storage: () => sessionStorage,
  key: "homie-applied",
  initial: null,
  parse: (raw) => {
    const prefs = parsePreferences(raw);
    if (!prefs || !isRecord(raw)) return null;
    return { ...prefs, destination: typeof raw.destination === "string" ? raw.destination : null };
  },
});
