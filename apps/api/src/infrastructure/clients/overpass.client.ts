import { z } from "zod";
import type { Logger } from "../../common/logger.js";
import { ExternalServiceError, fetchJson } from "../../common/http.js";
import type { LatLng } from "../../domain/room.js";
import { haversineKm } from "../../modules/commute/geo.js";
import { RequestSpacer } from "./request-spacer.js";

export const RADIUS_METERS = 1000;
// About a 4 minute walk; closer than the general radius so the "near bus stop" tag stays meaningful.
export const BUS_STOP_RADIUS_METERS = 300;
export type NearbyCategory = "supermarket" | "gym" | "food" | "bus_stop";
export interface NearbyPlace {
  id: string;
  name: string;
  category: NearbyCategory;
  distanceMeters: number;
}
export interface NearbyClient {
  find(point: LatLng): Promise<NearbyPlace[]>;
}

const coordinates = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
const result = z.object({
  // Overpass can report a timeout with HTTP 200 and incomplete results.
  remark: z.never().optional(),
  elements: z.array(
    z
      .object({
        type: z.enum(["node", "way", "relation"]),
        id: z.number().int().positive(),
        tags: z.record(z.string(), z.string()).optional(),
        center: coordinates.optional(),
      })
      .extend(coordinates.partial().shape),
  ),
});

function categoryOf(tags: Record<string, string>): NearbyCategory | undefined {
  if (tags.highway === "bus_stop") return "bus_stop";
  if (tags.shop === "supermarket") return "supermarket";
  if (tags.leisure === "fitness_centre" || tags.amenity === "gym" || tags.sport === "fitness")
    return "gym";
  if (["restaurant", "cafe", "fast_food", "food_court"].includes(tags.amenity)) return "food";
}

export class OverpassClient implements NearbyClient {
  private spacer = new RequestSpacer(1000, 3000);
  constructor(
    private url: string,
    private fetchFn = fetch,
    private fallbackUrl?: string,
    private logger?: Logger,
  ) {}

  private async query(url: string, data: string, backup: boolean, timeoutMs: number) {
    try {
      const raw = await fetchJson(
        "overpass",
        this.fetchFn,
        url,
        {
          method: "POST",
          headers: { "User-Agent": "Homie/0.5 (https://github.com/wzyle/Software-Engineering)" },
          body: new URLSearchParams({ data }),
        },
        timeoutMs,
      );
      return result.parse(raw).elements;
    } catch (error) {
      const reason =
        error instanceof ExternalServiceError
          ? error.message
          : error instanceof z.ZodError && error.issues.some((issue) => issue.path[0] === "remark")
            ? "incomplete response"
            : "invalid response";
      this.logger?.warn({ backup, reason }, "Overpass lookup failed");
      throw error;
    }
  }

  async find(point: LatLng) {
    // Use the spatial index, then discard corners outside each radius below.
    const box = (radius: number) => {
      const dy = radius / 110_000;
      const dx = dy / Math.cos((point.lat * Math.PI) / 180);
      return "(" + [point.lat - dy, point.lng - dx, point.lat + dy, point.lng + dx].join(",") + ")";
    };
    const bounds = box(RADIUS_METERS);
    const data = `[out:json][timeout:4];(
      nwr["shop"="supermarket"]${bounds};
      nwr["leisure"="fitness_centre"]${bounds};
      nwr["sport"="fitness"]${bounds};
      node["highway"="bus_stop"]${box(BUS_STOP_RADIUS_METERS)};
      nwr["amenity"~"^(gym|restaurant|cafe|fast_food|food_court)$"]${bounds};
    );out center;`;
    // Include queueing and both response bodies in the budget below the web's 15 s limit.
    const deadline = Date.now() + 13_500;
    const fallback = this.fallbackUrl === this.url ? undefined : this.fallbackUrl;
    const elements = await this.spacer.run(async () => {
      try {
        return await this.query(this.url, data, false, fallback ? 5000 : 9500);
      } catch (error) {
        const remaining = deadline - Date.now();
        if (!fallback || remaining <= 0) throw error;
        return this.query(fallback, data, true, remaining);
      }
    });
    const places: NearbyPlace[] = [];
    for (const element of elements) {
      const { lat, lon } = element.center ?? element;
      const tags = element.tags ?? {};
      const category = categoryOf(tags);
      // Many OSM bus stops have no name; they still count.
      const name =
        (tags["name:vi"] || tags.name || tags.brand)?.trim() ||
        (category === "bus_stop" ? "Trạm xe buýt" : undefined);
      if (lat === undefined || lon === undefined || !name || !category) continue;
      const distanceMeters = Math.round(haversineKm(point, { lat, lng: lon }) * 1000);
      if (distanceMeters <= (category === "bus_stop" ? BUS_STOP_RADIUS_METERS : RADIUS_METERS))
        places.push({ id: element.type + "/" + element.id, name, category, distanceMeters });
    }
    return places.sort((a, b) => a.distanceMeters - b.distanceMeters);
  }
}
