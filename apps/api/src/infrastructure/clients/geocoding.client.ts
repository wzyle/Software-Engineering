import { z } from "zod";
import { fetchJson, type FetchFn } from "../../common/http.js";
import { searchCatalog } from "../../modules/places/place-index.js";

export interface PlaceSuggestion {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface GeocodingClient {
  /** Throws ExternalServiceError when a remote service fails. */
  search(query: string, limit: number): Promise<PlaceSuggestion[]>;
}

/** The shared catalogue of places and Metro stations. Always available, works offline. */
export class StaticGeocodingClient implements GeocodingClient {
  async search(query: string, limit: number): Promise<PlaceSuggestion[]> {
    return searchCatalog(query, limit);
  }
}

const mapboxResponse = z.object({
  features: z
    .array(
      z.object({
        geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
        properties: z.object({
          name: z.string(),
          full_address: z.string().optional(),
          place_formatted: z.string().optional(),
        }),
      }),
    )
    .default([]),
});

/** Bounding box of Ho Chi Minh City: min lng, min lat, max lng, max lat. */
const HCM_BBOX = "106.35,10.35,107.05,11.2";

/** Mapbox Geocoding API v6 (forward), restricted to Vietnam and the HCMC bounding box. */
export class MapboxGeocodingClient implements GeocodingClient {
  constructor(
    private readonly token: string,
    private readonly timeoutMs: number,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  async search(query: string, limit: number): Promise<PlaceSuggestion[]> {
    const params = new URLSearchParams({
      q: query,
      country: "vn",
      language: "vi",
      bbox: HCM_BBOX,
      limit: String(limit),
      access_token: this.token,
    });
    const url = `https://api.mapbox.com/search/geocode/v6/forward?${params.toString()}`;
    const body = await fetchJson("geocoding", this.fetchFn, url, {}, this.timeoutMs);
    const parsed = mapboxResponse.safeParse(body);
    if (!parsed.success) return [];
    return parsed.data.features.map((feature) => ({
      name: feature.properties.name,
      address: feature.properties.full_address ?? feature.properties.place_formatted ?? "",
      lng: feature.geometry.coordinates[0],
      lat: feature.geometry.coordinates[1],
    }));
  }
}
