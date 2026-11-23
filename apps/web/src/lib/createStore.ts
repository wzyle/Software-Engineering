export interface Store<T> {
  getSnapshot: () => T;
  subscribe: (listener: () => void) => () => void;
  set: (value: T) => void;
}

interface PersistentStoreOptions<T> {
  storage: () => Storage;
  key: string;
  initial: T;
  /** Validates raw JSON read from storage. Return null to fall back to `initial`. */
  parse: (raw: unknown) => T | null;
}

/**
 * A tiny external store backed by Web Storage, shaped for `useSyncExternalStore`.
 * Reads are cached so snapshots are referentially stable between changes.
 */
export function createPersistentStore<T>({
  storage,
  key,
  initial,
  parse,
}: PersistentStoreOptions<T>): Store<T> {
  const listeners = new Set<() => void>();
  let cache: T | undefined;

  function read(): T {
    try {
      const raw = storage().getItem(key);
      if (raw === null) return initial;
      return parse(JSON.parse(raw)) ?? initial;
    } catch {
      return initial;
    }
  }

  function notify() {
    listeners.forEach((listener) => listener());
  }

  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) {
      cache = undefined;
      notify();
    }
  });

  return {
    getSnapshot() {
      if (cache === undefined) cache = read();
      return cache;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set(value) {
      cache = value;
      try {
        storage().setItem(key, JSON.stringify(value));
      } catch {
        // Storage can be unavailable (private mode, quota); keep the in-memory value.
      }
      notify();
    },
  };
}
