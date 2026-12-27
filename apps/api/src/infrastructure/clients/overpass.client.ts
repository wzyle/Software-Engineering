import { z } from "zod";
import { fetchJson } from "../../common/http.js";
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
  ) {}

  async find(point: LatLng) {
    const around = "(around:" + RADIUS_METERS + "," + point.lat + "," + point.lng + ")";
    const data = `[out:json][timeout:7];(
      nwr["shop"="supermarket"]${around};
      nwr["leisure"="fitness_centre"]${around};
      nwr["sport"="fitness"]${around};
      node["highway"="bus_stop"](around:${BUS_STOP_RADIUS_METERS},${point.lat},${point.lng});
      nwr["amenity"~"^(gym|restaurant|cafe|fast_food|food_court)$"]${around};
    );out center;`;
    const raw = await this.spacer.run(() =>
      fetchJson(
        "overpass",
        this.fetchFn,
        this.url,
        {
          method: "POST",
          headers: { "User-Agent": "Homie/0.5 (https://github.com/wzyle/Software-Engineering)" },
          body: new URLSearchParams({ data }),
        },
        9500,
      ),
    );
    const places: NearbyPlace[] = [];
    for (const element of result.parse(raw).elements) {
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
