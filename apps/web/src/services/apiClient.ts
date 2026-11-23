/**
 * Minimal typed fetch wrapper for the Homie API (proxied by Vite in development).
 * The mock services do not use it yet; an HTTP `RoomService` will build on it.
 */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiGet<T>(
  path: string,
  parse: (payload: unknown) => T,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(path, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) {
    throw new ApiError(response.status, `GET ${path} returned ${response.status}`);
  }
  return parse(await response.json());
}
