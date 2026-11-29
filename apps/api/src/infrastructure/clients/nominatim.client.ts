import { z } from "zod";
import { ExternalServiceError, fetchJson, type FetchFn } from "../../common/http.js";
import { HCM_BOUNDS } from "../../modules/searches/destination-rules.js";
import type { GeocodingClient, PlaceSuggestion } from "./geocoding.client.js";
import type { RequestSpacer } from "./request-spacer.js";

/** Identifies the application, as the usage policy asks. No personal data. */
export const NOMINATIM_USER_AGENT = "Homie-PA4/0.1";
export const NOMINATIM_TIMEOUT_MS = 3000;
const CACHE_SIZE = 500;
/** The limits of a destination in POST /searches. */
const MAX_NAME = 200;
const MAX_ADDRESS = 300;

const response = z.array(
  z.object({
    name: z.string().optional(),
    display_name: z.string(),
    lat: z.coerce.number(),
    lon: z.coerce.number(),
  }),
);

export interface NominatimOptions {
  baseUrl: string;
  /** Keeps requests at least a second apart, as the usage policy requires */
  spacer?: RequestSpacer | undefined;
  timeoutMs?: number | undefined;
  fetchFn?: FetchFn | undefined;
}

/**
 * Place search on OpenStreetMap's Nominatim, no key needed. Answers are kept in memory, one entry
 * per query. The public service forbids search-as-you-type: call it only for a search the user
 * asked for. https://operations.osmfoundation.org/policies/nominatim/
 */
export class NominatimGeocodingClient implements GeocodingClient {
  private readonly cache = new Map<string, Promise<PlaceSuggestion[]>>();

  constructor(private readonly options: NominatimOptions) {}

  async search(query: string, limit: number): Promise<PlaceSuggestion[]> {
    const key = `${limit}:${query.trim().replace(/\s+/g, " ").toLowerCase()}`;
    const known = this.cache.get(key);
    if (known) return known;

    // The promise is cached, so the same query twice at once sends one request.
    const answer = this.request(query, limit);
    this.cache.set(key, answer);
    if (this.cache.size > CACHE_SIZE) {
      this.cache.delete(this.cache.keys().next().value as string);
    }
    answer.catch(() => this.cache.delete(key));
    return answer;
  }

  private async request(query: string, limit: number): Promise<PlaceSuggestion[]> {
    const { baseUrl, spacer, timeoutMs = NOMINATIM_TIMEOUT_MS, fetchFn = fetch } = this.options;
    const { minLat, maxLat, minLng, maxLng } = HCM_BOUNDS;
    const params = new URLSearchParams({
      q: query.trim(),
      format: "jsonv2",
      countrycodes: "vn",
      viewbox: `${minLng},${maxLat},${maxLng},${minLat}`,
      bounded: "1",
      limit: String(limit),
      "accept-language": "vi",
    });
    const send = () =>
      fetchJson(
        "nominatim",
        fetchFn,
        `${baseUrl.replace(/\/+$/, "")}/search?${params.toString()}`,
        { headers: { "User-Agent": NOMINATIM_USER_AGENT } },
        timeoutMs,
      );
    const parsed = response.safeParse(await (spacer ? spacer.run(send) : send()));
    if (!parsed.success) throw new ExternalServiceError("nominatim", "unexpected response");

    return parsed.data.map((item) => {
      const [first = "", ...rest] = item.display_name.split(", ");
      const name = item.name?.trim() || first;
      return {
        name: name.slice(0, MAX_NAME),
        // The name usually opens the full address and is not repeated.
        address: (first === name ? rest.join(", ") : item.display_name).slice(0, MAX_ADDRESS),
        lat: item.lat,
        lng: item.lon,
      };
    });
  }
}
