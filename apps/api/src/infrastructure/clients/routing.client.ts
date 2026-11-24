import { z } from "zod";
import { fetchJson, type FetchFn } from "../../common/http.js";
import type { LatLng } from "../../domain/room.js";

export interface RouteResult {
  /** Road distance in km */
  distanceKm: number;
}

export interface RoutingClient {
  /** Returns null when no route exists. Throws ExternalServiceError when the service fails. */
  route(from: LatLng, to: LatLng): Promise<RouteResult | null>;
}

/** Used when no routing service is configured: never answers, so callers fall back to estimates. */
export class NoopRoutingClient implements RoutingClient {
  async route(): Promise<RouteResult | null> {
    return null;
  }
}

const osrmResponse = z.object({
  code: z.string(),
  routes: z.array(z.object({ distance: z.number().nonnegative() })).default([]),
});

/** OSRM HTTP API (`/route/v1/driving`). Only the road distance is used. */
export class OsrmRoutingClient implements RoutingClient {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  async route(from: LatLng, to: LatLng): Promise<RouteResult | null> {
    const base = this.baseUrl.replace(/\/+$/, "");
    const coordinates = `${from.lng},${from.lat};${to.lng},${to.lat}`;
    const url = `${base}/route/v1/driving/${coordinates}?overview=false`;
    const body = await fetchJson("routing", this.fetchFn, url, {}, this.timeoutMs);
    const parsed = osrmResponse.safeParse(body);
    const first = parsed.success ? parsed.data.routes[0] : undefined;
    if (!first) return null;
    return { distanceKm: first.distance / 1000 };
  }
}
