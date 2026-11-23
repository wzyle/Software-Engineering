import { useCallback, useSyncExternalStore } from "react";
import type { Store } from "@/lib/createStore";
import {
  appliedStore,
  compareStore,
  destinationStore,
  MAX_COMPARE_ROOMS,
  preferencesStore,
} from "@/services/browserStores";
import type { AppliedPreferences, Preferences } from "@/types/preferences";

function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

/** The commute destination name shared by every page. */
export function useDestination(): readonly [string | null, (name: string | null) => void] {
  return [useStore(destinationStore), destinationStore.set];
}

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
  ids: readonly number[];
  isFull: boolean;
  has: (id: number) => boolean;
  /** Adds or removes the room; returns "full" without changing anything at the 4-room limit. */
  toggle: (id: number) => CompareToggleResult;
  /** Adds as many of the ids as fit. Returns false when some could not be added. */
  addMany: (ids: readonly number[]) => boolean;
  setIds: (ids: readonly number[]) => void;
  clear: () => void;
}

export function useCompare(): CompareSelection {
  const ids = useStore(compareStore);

  const toggle = useCallback((id: number): CompareToggleResult => {
    const current = compareStore.getSnapshot();
    if (current.includes(id)) {
      compareStore.set(current.filter((x) => x !== id));
      return "removed";
    }
    if (current.length >= MAX_COMPARE_ROOMS) return "full";
    compareStore.set([...current, id]);
    return "added";
  }, []);

  const addMany = useCallback((newIds: readonly number[]): boolean => {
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
