export type FetchFn = typeof fetch;

/** A failed call to an external service. The message never contains URLs, tokens or response bodies. */
export class ExternalServiceError extends Error {
  readonly service: string;

  constructor(service: string, message: string) {
    super(`${service}: ${message}`);
    this.name = "ExternalServiceError";
    this.service = service;
  }
}

/** Calls fetch with a timeout and parses the JSON response. Throws ExternalServiceError on any failure. */
export async function fetchJson(
  service: string,
  fetchFn: FetchFn,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<unknown> {
  const signal = AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await fetchFn(url, { ...init, signal });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    throw new ExternalServiceError(
      service,
      timedOut ? `timed out after ${timeoutMs} ms` : "request failed",
    );
  }
  if (!response.ok) throw new ExternalServiceError(service, `HTTP ${response.status}`);
  try {
    return await response.json();
  } catch {
    if (signal.aborted) throw new ExternalServiceError(service, "timed out reading response");
    throw new ExternalServiceError(service, "response is not valid JSON");
  }
}
