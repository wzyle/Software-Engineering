import type { Logger } from "../../common/logger.js";
import type {
  GeocodingClient,
  PlaceSuggestion,
} from "../../infrastructure/clients/geocoding.client.js";
import { isInsideHcm } from "../searches/destination-rules.js";

const MAX_SUGGESTIONS = 8;

/**
 * Suggests destinations. The built-in list always answers; a remote geocoder (Mapbox, when a token
 * exists) adds more places, and its failures are logged and ignored.
 */
export class PlaceService {
  constructor(
    private readonly staticGeocoding: GeocodingClient,
    private readonly remoteGeocoding: GeocodingClient | undefined,
    private readonly logger: Logger,
  ) {}

  async suggest(query: string): Promise<PlaceSuggestion[]> {
    const known = await this.staticGeocoding.search(query, MAX_SUGGESTIONS);
    const remote = await this.searchRemote(query);

    const seen = new Set<string>();
    const merged: PlaceSuggestion[] = [];
    for (const place of [...known, ...remote]) {
      const key = place.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push({ name: place.name, address: place.address, lat: place.lat, lng: place.lng });
    }
    return merged.slice(0, MAX_SUGGESTIONS);
  }

  private async searchRemote(query: string): Promise<PlaceSuggestion[]> {
    if (!this.remoteGeocoding) return [];
    try {
      const places = await this.remoteGeocoding.search(query, MAX_SUGGESTIONS);
      return places.filter(isInsideHcm);
    } catch (error) {
      this.logger.warn({ err: error }, "geocoding failed, using the built-in places only");
      return [];
    }
  }
}
