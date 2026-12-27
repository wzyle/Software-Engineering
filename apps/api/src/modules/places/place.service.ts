import type { Logger } from "../../common/logger.js";
import type {
  GeocodingClient,
  PlaceSuggestion,
} from "../../infrastructure/clients/geocoding.client.js";
import { haversineKm } from "../commute/geo.js";
import { isInsideHcm } from "../searches/destination-rules.js";
import { placeKey } from "./place-index.js";

const MAX_SUGGESTIONS = 8;
/** Two results this close, one name containing the other, are the same place. */
const SAME_PLACE_KM = 0.15;

/**
 * The same name (names identify destinations in the web app, so they must differ), or the same spot
 * under a longer or shorter name.
 */
function isSamePlace(a: PlaceSuggestion, b: PlaceSuggestion): boolean {
  // The district in brackets of a catalogue name is not part of the name.
  const bare = (name: string) => placeKey(name.replace(/\s*\([^)]*\)\s*$/, ""));
  const [left, right] = [bare(a.name), bare(b.name)];
  if (left === right) return true;
  const contains = ` ${left} `.includes(` ${right} `) || ` ${right} `.includes(` ${left} `);
  return contains && haversineKm(a, b) <= SAME_PLACE_KM;
}

/**
 * Suggests destinations. The built-in catalogue always answers and comes first. Mapbox (when a token
 * exists) adds places to every call. OpenStreetMap's Nominatim adds places only to a search the user
 * asked for (`external`), because its public service forbids search-as-you-type. A failing remote
 * service is logged and ignored.
 */
export class PlaceService {
  constructor(
    private readonly staticGeocoding: GeocodingClient,
    private readonly remoteGeocoding: GeocodingClient | undefined,
    private readonly logger: Logger,
    private readonly openGeocoding?: GeocodingClient | undefined,
  ) {}

  async suggest(query: string, external = false): Promise<PlaceSuggestion[]> {
    const known = await this.staticGeocoding.search(query, MAX_SUGGESTIONS);
    const [mapbox, open] = await Promise.all([
      this.searchRemote(this.remoteGeocoding, query),
      this.searchRemote(external ? this.openGeocoding : undefined, query),
    ]);

    return this.merge([...known, ...mapbox, ...open]);
  }

  /** Listing coordinates are stored. Use the catalogue and the configured open geocoder. */
  async suggestForListing(query: string): Promise<PlaceSuggestion[]> {
    const [known, open] = await Promise.all([
      this.staticGeocoding.search(query, MAX_SUGGESTIONS),
      this.searchRemote(this.openGeocoding, query),
    ]);
    return [...known, ...open];
  }

  private merge(places: PlaceSuggestion[]): PlaceSuggestion[] {
    const merged: PlaceSuggestion[] = [];
    for (const { name, address, lat, lng } of places) {
      const place = { name, address, lat, lng };
      if (!merged.some((kept) => isSamePlace(kept, place))) merged.push(place);
    }
    return merged.slice(0, MAX_SUGGESTIONS);
  }

  private async searchRemote(
    client: GeocodingClient | undefined,
    query: string,
  ): Promise<PlaceSuggestion[]> {
    if (!client) return [];
    try {
      const places = await client.search(query, MAX_SUGGESTIONS);
      return places.filter(isInsideHcm);
    } catch (error) {
      this.logger.warn({ err: error }, "geocoding failed, continuing without it");
      return [];
    }
  }
}
