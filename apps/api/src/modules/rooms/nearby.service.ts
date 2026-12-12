import { AppError } from "../../common/errors.js";
import {
  RADIUS_METERS,
  type NearbyClient,
  type NearbyPlace,
} from "../../infrastructure/clients/overpass.client.js";
import type { RoomService } from "./room.service.js";

export interface NearbyResult {
  radiusMeters: number;
  items: NearbyPlace[];
}

const CACHE_MS = 60 * 60 * 1000;

export class NearbyService {
  private cache = new Map<string, { expires: number; data: NearbyResult }>();
  private pending = new Map<string, Promise<NearbyResult>>();
  constructor(
    private rooms: RoomService,
    private client: NearbyClient | undefined,
    private now: () => Date,
  ) {}

  async forRoom(roomId: string) {
    const {
      room: { lat, lng },
    } = await this.rooms.getDetails(roomId, undefined);
    if (!this.client) throw unavailable();
    const key = lat + "," + lng;
    const cached = this.cache.get(key);
    if (cached && cached.expires > this.now().getTime()) return cached.data;
    const pending = this.pending.get(key);
    if (pending) return pending;
    const request = this.client
      .find({ lat, lng })
      .then((places) => {
        const counts = new Map<string, number>();
        const items = places.filter(({ category }) => {
          const count = counts.get(category) ?? 0;
          counts.set(category, count + 1);
          return count < 3;
        });
        const data = { radiusMeters: RADIUS_METERS, items };
        this.cache.delete(key);
        const oldest = this.cache.keys().next().value;
        if (this.cache.size >= 500 && oldest !== undefined) this.cache.delete(oldest);
        this.cache.set(key, { expires: this.now().getTime() + CACHE_MS, data });
        return data;
      })
      .catch(() => {
        throw unavailable();
      })
      .finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }
}
const unavailable = () => new AppError(503, "NEARBY_UNAVAILABLE", "Nearby places unavailable");
