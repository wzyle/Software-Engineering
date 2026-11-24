import { mapWithConcurrency } from "../../common/concurrency.js";
import type { Logger } from "../../common/logger.js";
import type { Commute } from "../../domain/commute.js";
import type { Room } from "../../domain/room.js";
import type { Destination } from "../../domain/search.js";
import type {
  CachedCommute,
  CommuteCacheRepository,
} from "../../infrastructure/repositories/commute-cache.repository.js";
import type { RoutingClient } from "../../infrastructure/clients/routing.client.js";
import { estimateCommute, motorbikeMinutes, walkingMinutes } from "./estimator.js";
import { destinationKey } from "./geo.js";

export interface CommuteService {
  /** One commute per destination, in the same order as `destinations`. */
  commutesFor(room: Room, destinations: readonly Destination[]): Promise<Commute[]>;
  /** Commutes for many rooms, keyed by room id. */
  commutesForRooms(
    rooms: readonly Room[],
    destinations: readonly Destination[],
  ): Promise<Map<string, Commute[]>>;
}

/** Calls to the routing service run at most this many at a time. */
const ROUTING_CONCURRENCY = 6;

const round1 = (value: number) => Math.round(value * 10) / 10;

function fromCache(cached: CachedCommute, destination: Destination): Commute {
  return {
    destinationName: destination.name,
    distanceKm: cached.distanceKm,
    motorbike: {
      minutes: cached.motorbikeMin,
      km: cached.motorbikeKm,
      source: "routing",
      fromCache: true,
    },
    walking: { minutes: cached.walkingMin, source: "routing", fromCache: true },
    bus: { minutes: cached.busMin, route: cached.busRoute, source: "estimate" },
    metro: {
      available: cached.metroMin !== null,
      minutes: cached.metroMin,
      station: cached.metroStation,
      source: "estimate",
    },
  };
}

function toCacheEntry(roomId: string, key: string, commute: Commute, now: Date): CachedCommute {
  return {
    roomId,
    destinationKey: key,
    distanceKm: commute.distanceKm,
    motorbikeMin: commute.motorbike.minutes,
    motorbikeKm: commute.motorbike.km,
    walkingMin: commute.walking.minutes,
    busMin: commute.bus.minutes,
    busRoute: commute.bus.route,
    metroMin: commute.metro.minutes,
    metroStation: commute.metro.station,
    computedAt: now,
  };
}

/**
 * Commute lookup, in this order: commuteCache (fromCache is true), then the routing service (OSRM),
 * then the estimate from the straight-line distance. Only routed answers are saved in the cache,
 * never estimates. Motorbike and walking times use the routed road distance; bus and metro are
 * always estimates. A routing or cache failure is logged and never fails the request.
 */
export class DefaultCommuteService implements CommuteService {
  constructor(
    private readonly routing: RoutingClient,
    private readonly cache: CommuteCacheRepository,
    private readonly logger: Logger,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async commutesFor(room: Room, destinations: readonly Destination[]): Promise<Commute[]> {
    return Promise.all(destinations.map((destination) => this.commuteTo(room, destination)));
  }

  async commutesForRooms(
    rooms: readonly Room[],
    destinations: readonly Destination[],
  ): Promise<Map<string, Commute[]>> {
    if (destinations.length === 0) return new Map(rooms.map((room) => [room.id, []]));
    const results = await mapWithConcurrency(rooms, ROUTING_CONCURRENCY, (room) =>
      this.commutesFor(room, destinations),
    );
    return new Map(rooms.map((room, index) => [room.id, results[index] ?? []]));
  }

  private async commuteTo(room: Room, destination: Destination): Promise<Commute> {
    const key = destinationKey(destination);
    const cached = await this.readCache(room.id, key);
    if (cached) return fromCache(cached, destination);

    const estimate = estimateCommute({ id: room.id, ...room.location }, destination);
    let routedKm: number | null = null;
    try {
      routedKm = (await this.routing.route(room.location, destination))?.distanceKm ?? null;
    } catch (error) {
      this.logger.warn({ err: error, roomId: room.id }, "routing failed, using estimate");
    }
    if (routedKm === null) return estimate;

    const routed: Commute = {
      ...estimate,
      motorbike: {
        minutes: motorbikeMinutes(routedKm),
        km: round1(routedKm),
        source: "routing",
        fromCache: false,
      },
      walking: { minutes: walkingMinutes(routedKm), source: "routing", fromCache: false },
    };
    await this.writeCache(toCacheEntry(room.id, key, routed, this.now()));
    return routed;
  }

  private async readCache(roomId: string, key: string): Promise<CachedCommute | null> {
    try {
      return await this.cache.find(roomId, key);
    } catch (error) {
      this.logger.warn({ err: error, roomId }, "commute cache read failed");
      return null;
    }
  }

  private async writeCache(entry: CachedCommute): Promise<void> {
    try {
      await this.cache.save(entry);
    } catch (error) {
      this.logger.warn({ err: error, roomId: entry.roomId }, "commute cache write failed");
    }
  }
}
