import { useCallback, useSyncExternalStore } from "react";
import type { Store } from "@/lib/createStore";
import {
  appliedStore,
  compareStore,
  destinationsStore,
  MAX_COMPARE_ROOMS,
  placeHistoryStore,
  preferencesStore,
  searchHistoryStore,
} from "@/services/browserStores";
import type { AppliedPreferences, Preferences } from "@/types/preferences";

function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

/** The destinations the user chose, shared by every page. */
export function useChosenDestinations() {
  return [useStore(destinationsStore), destinationsStore.set] as const;
}

export const useSearchHistory = () => useStore(searchHistoryStore);
export const usePlaceHistory = () => useStore(placeHistoryStore);

export function usePreferences(): readonly [Preferences, (prefs: Preferences) => void] {
  return [useStore(preferencesStore), preferencesStore.set];
}

export function useAppliedPreferences(): AppliedPreferences | null {
  return useStore(appliedStore);
}

export function applyPreferences(prefs: Preferences, destination: string | null): void {
  appliedStore.set({ ...prefs, destination });
}

export type CompareToggleResult = "added" | "removed" | "full";

export interface CompareSelection {
  ids: readonly string[];
  isFull: boolean;
  has: (id: string) => boolean;
  /** Adds or removes the room; returns "full" without changing anything at the 4-room limit. */
  toggle: (id: string) => CompareToggleResult;
  /** Adds as many of the ids as fit. Returns false when some could not be added. */
  addMany: (ids: readonly string[]) => boolean;
  setIds: (ids: readonly string[]) => void;
  clear: () => void;
}

export function useCompare(): CompareSelection {
  const ids = useStore(compareStore);

  const toggle = useCallback((id: string): CompareToggleResult => {
    const current = compareStore.getSnapshot();
    if (current.includes(id)) {
      compareStore.set(current.filter((x) => x !== id));
      return "removed";
    }
    if (current.length >= MAX_COMPARE_ROOMS) return "full";
    compareStore.set([...current, id]);
    return "added";
  }, []);

  const addMany = useCallback((newIds: readonly string[]): boolean => {
    const next = [...compareStore.getSnapshot()];
    let complete = true;
    for (const id of newIds) {
      if (next.includes(id)) continue;
      if (next.length >= MAX_COMPARE_ROOMS) {
        complete = false;
        continue;
      }
      next.push(id);
    }
    compareStore.set(next);
    return complete;
  }, []);

  return {
    ids,
    isFull: ids.length >= MAX_COMPARE_ROOMS,
    has: (id) => ids.includes(id),
    toggle,
    addMany,
    setIds: compareStore.set,
    clear: () => compareStore.set([]),
  };
}
