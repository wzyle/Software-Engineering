import type { Logger } from "../../common/logger.js";
import { OverpassClient, type NearbyClient } from "./overpass.client.js";
import type { AppConfig } from "../../config/env.js";
import { HttpGeminiClient, type GeminiClient } from "./gemini.client.js";
import {
  MapboxGeocodingClient,
  StaticGeocodingClient,
  type GeocodingClient,
} from "./geocoding.client.js";
import { NOMINATIM_TIMEOUT_MS, NominatimGeocodingClient } from "./nominatim.client.js";
import { RequestSpacer } from "./request-spacer.js";
import { NoopRoutingClient, OsrmRoutingClient, type RoutingClient } from "./routing.client.js";

/** A route request that would wait longer than this for its turn is answered by an estimate. */
const ROUTING_MAX_WAIT_MS = 10_000;
/** The usage policy of the public Nominatim service: at most one request per second. */
const NOMINATIM_MIN_INTERVAL_MS = 1000;

export interface Clients {
  nearby?: NearbyClient;
  /** undefined when no GEMINI_API_KEY is set; callers then use their rule-based fallback. */
  gemini: GeminiClient | undefined;
  routing: RoutingClient;
  /** The remote geocoder, undefined when no MAPBOX_TOKEN is set. The static list is always used too. */
  remoteGeocoding: GeocodingClient | undefined;
  staticGeocoding: GeocodingClient;
  /** Nominatim, undefined when NOMINATIM_URL is "off". Only asked for explicit searches. */
  openGeocoding?: GeocodingClient | undefined;
}

export function createClients(config: AppConfig, logger?: Logger): Clients {
  if (!config.overpassUrl) logger?.warn("Nearby places disabled by OVERPASS_URL");
  const timeout = config.externalTimeoutMs;
  return {
    nearby: config.overpassUrl
      ? new OverpassClient(config.overpassUrl, fetch, config.overpassFallbackUrl, logger)
      : undefined,
    gemini: config.geminiApiKey
      ? new HttpGeminiClient(config.geminiApiKey, config.geminiModel, config.geminiTimeoutMs)
      : undefined,
    routing: config.routingUrl
      ? new OsrmRoutingClient({
          roadUrl: config.routingUrl,
          footUrl: config.routingFootUrl,
          timeoutMs: timeout,
          spacer: new RequestSpacer(config.routingMinIntervalMs, ROUTING_MAX_WAIT_MS),
        })
      : new NoopRoutingClient(),
    remoteGeocoding: config.mapboxToken
      ? new MapboxGeocodingClient(config.mapboxToken, timeout)
      : undefined,
    staticGeocoding: new StaticGeocodingClient(),
    openGeocoding: config.nominatimUrl
      ? new NominatimGeocodingClient({
          baseUrl: config.nominatimUrl,
          spacer: new RequestSpacer(NOMINATIM_MIN_INTERVAL_MS, NOMINATIM_TIMEOUT_MS),
        })
      : undefined,
  };
}

export type { GeminiClient, GeocodingClient, RoutingClient };
