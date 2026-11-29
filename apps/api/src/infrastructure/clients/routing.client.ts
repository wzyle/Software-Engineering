import { z } from "zod";
import { ExternalServiceError, fetchJson, type FetchFn } from "../../common/http.js";
import type { LatLng } from "../../domain/room.js";
import type { RequestSpacer } from "./request-spacer.js";

/** Which routing service is asked: the road one, or the one for walking. */
export type TravelMode = "motorbike" | "walking";

/** [lat, lng], the order web maps use. */
export type RoutePoint = [lat: number, lng: number];

export interface RouteResult {
  /** Distance along the route in km */
  distanceKm: number;
  /** The duration the service reports for its own profile. Homie computes its own minutes. */
  durationMin: number;
  geometry: RoutePoint[];
}

export interface RoutingClient {
  /** One route with its shape. Returns null when no route exists. */
  route(from: LatLng, to: LatLng, mode: TravelMode): Promise<RouteResult | null>;
  /**
   * Route distances in km, `result[origin][target]`, null for a pair without a route. One call
   * covers many pairs, which keeps a search within the limits of a public service.
   */
  distances(
    origins: readonly LatLng[],
    targets: readonly LatLng[],
    mode: TravelMode,
  ): Promise<Array<Array<number | null>>>;
}

/** Both methods throw ExternalServiceError when the service fails. */
const noDistances = (origins: readonly LatLng[], targets: readonly LatLng[]) =>
  origins.map(() => targets.map(() => null));

/** Used when no routing service is configured: never answers, so callers fall back to estimates. */
export class NoopRoutingClient implements RoutingClient {
  async route(): Promise<RouteResult | null> {
    return null;
  }

  async distances(origins: readonly LatLng[], targets: readonly LatLng[]) {
    return noDistances(origins, targets);
  }
}

/** The default `max-table-size` of an OSRM server: coordinates in one table request. */
export const MAX_TABLE_COORDINATES = 100;

/** A table is slower than a route, above all on a public server right after another request. */
export const TABLE_TIMEOUT_MS = 12_000;
export const TABLE_MAX_WAIT_MS = 12_000;

/** Names the application to the service, as its usage policy asks. No personal data. */
export const ROUTING_USER_AGENT = "Homie-room-search-demo/0.1";

const routeResponse = z.object({
  code: z.string(),
  routes: z
    .array(
      z.object({
        distance: z.number().nonnegative(),
        duration: z.number().nonnegative(),
        geometry: z.object({
          /** GeoJSON order: [lng, lat] */
          coordinates: z.array(z.tuple([z.number(), z.number()]).rest(z.number())).min(2),
        }),
      }),
    )
    .default([]),
});

const tableResponse = z.object({
  code: z.literal("Ok"),
  distances: z.array(z.array(z.number().nonnegative().nullable())),
});

export interface OsrmOptions {
  /** Base URL of the service for road travel */
  roadUrl: string;
  /** Base URL of the service for walking; the road service when not set */
  footUrl?: string | undefined;
  /** Timeout of a route request */
  timeoutMs: number;
  /** Timeout of a table request, TABLE_TIMEOUT_MS when not set */
  tableTimeoutMs?: number | undefined;
  /** Shared by every request, so the whole process stays within the rate limit */
  spacer?: RequestSpacer | undefined;
  fetchFn?: FetchFn | undefined;
}

/**
 * OSRM HTTP API. The profile segment of the path is always `driving`: an OSRM server answers with
 * the data it was built from, so the base URL is what selects the car or the foot profile.
 */
export class OsrmRoutingClient implements RoutingClient {
  constructor(private readonly options: OsrmOptions) {}

  async route(from: LatLng, to: LatLng, mode: TravelMode): Promise<RouteResult | null> {
    const body = await this.get(mode, "route", [from, to], "overview=full&geometries=geojson");
    const parsed = routeResponse.safeParse(body);
    const first = parsed.success ? parsed.data.routes[0] : undefined;
    if (!first) return null;
    return {
      distanceKm: first.distance / 1000,
      durationMin: first.duration / 60,
      geometry: first.geometry.coordinates.map(([lng, lat]): RoutePoint => [lat, lng]),
    };
  }

  /**
   * Always one table request, so a search sends at most one per travel mode. Origins that do not fit
   * next to the targets are not asked for and answer null: put the ones that matter most first.
   */
  async distances(origins: readonly LatLng[], targets: readonly LatLng[], mode: TravelMode) {
    if (origins.length === 0 || targets.length === 0) return noDistances(origins, targets);
    const fitting = MAX_TABLE_COORDINATES - targets.length;
    if (fitting < 1) throw new ExternalServiceError("routing", "too many targets for a table");

    const rows = await this.table(mode, origins.slice(0, fitting), targets);
    return [...rows, ...noDistances(origins.slice(fitting), targets)];
  }

  private async table(mode: TravelMode, origins: readonly LatLng[], targets: readonly LatLng[]) {
    const indexes = (from: number, count: number) =>
      Array.from({ length: count }, (_, i) => from + i).join(";");
    const query =
      `sources=${indexes(0, origins.length)}` +
      `&destinations=${indexes(origins.length, targets.length)}&annotations=distance`;
    const body = await this.get(mode, "table", [...origins, ...targets], query);
    const parsed = tableResponse.safeParse(body);
    const rows = parsed.success ? parsed.data.distances : undefined;
    if (rows?.length !== origins.length || rows.some((row) => row.length !== targets.length)) {
      throw new ExternalServiceError("routing", "unexpected table response");
    }
    return rows.map((row) => row.map((metres) => (metres === null ? null : metres / 1000)));
  }

  private async get(
    mode: TravelMode,
    service: "route" | "table",
    points: readonly LatLng[],
    query: string,
  ): Promise<unknown> {
    const { roadUrl, footUrl, spacer, fetchFn = fetch } = this.options;
    const isTable = service === "table";
    const timeoutMs = isTable
      ? (this.options.tableTimeoutMs ?? TABLE_TIMEOUT_MS)
      : this.options.timeoutMs;
    const base = (mode === "walking" ? (footUrl ?? roadUrl) : roadUrl).replace(/\/+$/, "");
    const coordinates = points.map(({ lat, lng }) => `${lng},${lat}`).join(";");
    // The timeout starts when the request is sent, not while it waits for its turn.
    const send = () =>
      fetchJson(
        "routing",
        fetchFn,
        `${base}/${service}/v1/driving/${coordinates}?${query}`,
        { headers: { "User-Agent": ROUTING_USER_AGENT } },
        timeoutMs,
      );
    return spacer ? spacer.run(send, isTable ? TABLE_MAX_WAIT_MS : undefined) : send();
  }
}
