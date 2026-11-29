import { useCallback, useEffect, useState } from "react";

export type Resource<T> =
  { status: "loading" } | { status: "error"; error: unknown } | { status: "ready"; data: T };

interface Settled<T> {
  key: string;
  load: (signal: AbortSignal) => Promise<T>;
  result: { status: "error"; error: unknown } | { status: "ready"; data: T };
}

/**
 * Loads async data. `load` must be referentially stable (module-level or useCallback);
 * `key` identifies what is loaded so a new key shows the loading state again.
 */
export function useResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
): { resource: Resource<T>; reload: () => void } {
  const [reloadCount, setReloadCount] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const fullKey = `${key}#${reloadCount}`;

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted)
          setSettled({ key: fullKey, load, result: { status: "ready", data } });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setSettled({ key: fullKey, load, result: { status: "error", error } });
      },
    );
    return () => {
      controller.abort();
    };
  }, [fullKey, load]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);
  const resource: Resource<T> =
    settled && settled.key === fullKey && settled.load === load
      ? settled.result
      : { status: "loading" };
  return { resource, reload };
}
