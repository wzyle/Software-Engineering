import { useCallback, useEffect, useState } from "react";

export type Resource<T> =
  { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

interface Settled<T> {
  key: string;
  result: { status: "error" } | { status: "ready"; data: T };
}

/**
 * Loads async data. `load` must be referentially stable (module-level or useCallback);
 * `key` identifies what is loaded so a new key shows the loading state again.
 */
export function useResource<T>(
  key: string,
  load: () => Promise<T>,
): { resource: Resource<T>; reload: () => void } {
  const [reloadCount, setReloadCount] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const fullKey = `${key}#${reloadCount}`;

  useEffect(() => {
    let cancelled = false;
    load().then(
      (data) => {
        if (!cancelled) setSettled({ key: fullKey, result: { status: "ready", data } });
      },
      () => {
        if (!cancelled) setSettled({ key: fullKey, result: { status: "error" } });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [fullKey, load]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);
  const resource: Resource<T> =
    settled && settled.key === fullKey ? settled.result : { status: "loading" };
  return { resource, reload };
}
