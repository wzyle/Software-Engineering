import type { AppConfig } from "../../config/env.js";
import { HttpGeminiClient, type GeminiClient } from "./gemini.client.js";
import {
  MapboxGeocodingClient,
  StaticGeocodingClient,
  type GeocodingClient,
} from "./geocoding.client.js";
import { NoopRoutingClient, OsrmRoutingClient, type RoutingClient } from "./routing.client.js";

export interface Clients {
  /** undefined when no GEMINI_API_KEY is set; callers then use their rule-based fallback. */
  gemini: GeminiClient | undefined;
  routing: RoutingClient;
  /** The remote geocoder, undefined when no MAPBOX_TOKEN is set. The static list is always used too. */
  remoteGeocoding: GeocodingClient | undefined;
  staticGeocoding: GeocodingClient;
}

export function createClients(config: AppConfig): Clients {
  const timeout = config.externalTimeoutMs;
  return {
    gemini: config.geminiApiKey
      ? new HttpGeminiClient(config.geminiApiKey, config.geminiModel, config.geminiTimeoutMs)
      : undefined,
    routing: config.routingUrl
      ? new OsrmRoutingClient(config.routingUrl, timeout)
      : new NoopRoutingClient(),
    remoteGeocoding: config.mapboxToken
      ? new MapboxGeocodingClient(config.mapboxToken, timeout)
      : undefined,
    staticGeocoding: new StaticGeocodingClient(),
  };
}

export type { GeminiClient, GeocodingClient, RoutingClient };
