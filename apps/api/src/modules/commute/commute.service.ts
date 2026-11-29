import { mapWithConcurrency } from "../../common/concurrency.js";
import type { Logger } from "../../common/logger.js";
import type { Commute } from "../../domain/commute.js";
import type { LatLng, Room } from "../../domain/room.js";
import type { Destination } from "../../domain/search.js";
import type {
  CachedCommute,
  CommuteCacheRepository,
} from "../../infrastructure/repositories/commute-cache.repository.js";
import type { RoutingClient, TravelMode } from "../../infrastructure/clients/routing.client.js";
import { estimateCommute, motorbikeMinutes, walkingMinutes, type MetroWalks } from "./estimator.js";
import { destinationKey } from "./geo.js";
import { planMetro, type MetroPlan } from "./metro.js";

export interface CommuteService {
  /** One commute per destination, in the same order as `destinations`. */
  commutesFor(room: Room, destinations: readonly Destination[]): Promise<Commute[]>;
  /** Commutes for many rooms, keyed by room id. */
  commutesForRooms(
    rooms: readonly Room[],
    destinations: readonly Destination[],
  ): Promise<Map<string, Commute[]>>;
}

/** Reads and writes of the cache run at most this many at a time. */
const CACHE_CONCURRENCY = 6;

const round1 = (value: number) => Math.round(value * 10) / 10;

interface Pair {
  room: Room;
  destination: Destination;
  cached: CachedCommute | null;
  /** null when Metro is not offered for this pair */
  plan: MetroPlan | null;
}

/** Looks up a routed distance by the coordinates of its two ends. */
type Distances = (from: LatLng, to: LatLng) => number | null;

const pointKey = ({ lat, lng }: LatLng) => `${lat},${lng}`;
const uniquePoints = (points: readonly LatLng[]) => [
  ...new Map(points.map((point) => [pointKey(point), { lat: point.lat, lng: point.lng }])).values(),
];

/**
 * Only the routed motorbike and walking values come from the cache. Bus and Metro are taken from a
 * fresh estimate, so a change of stations or formulas applies to every new calculation.
 */
function fromCache(cached: CachedCommute, estimate: Commute): Commute {
  return {
    ...estimate,
    distanceKm: cached.distanceKm,
    motorbike: {
      minutes: cached.motorbikeMin,
      km: cached.motorbikeKm,
      source: "routing",
      fromCache: true,
    },
    walking: { minutes: cached.walkingMin, source: "routing", fromCache: true },
  };
}

/** Replaces the estimated values for which a routed distance is known. */
function withRouted(estimate: Commute, roadKm: number | null, footKm: number | null): Commute {
  return {
    ...estimate,
    ...(roadKm !== null && {
      motorbike: {
        minutes: motorbikeMinutes(roadKm),
        km: round1(roadKm),
        source: "routing" as const,
        fromCache: false,
      },
    }),
    ...(footKm !== null && {
      walking: { minutes: walkingMinutes(footKm), source: "routing" as const, fromCache: false },
    }),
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
    busMin: null,
    busRoute: null,
    metroMin: null,
    metroStation: null,
    computedAt: now,
  };
}

/**
 * Commute lookup, in this order: commuteCache (fromCache is true), then the routing service (OSRM),
 * then the estimate. The routing service is asked for many pairs at once, so one calculation makes a
 * few requests whatever the number of rooms. Only pairs whose road and walking distances were both
 * routed are saved in the cache, never estimates. Bus and Metro are always estimates, recalculated on
 * every new calculation; the walks to and from Metro stations use routed distances when available.
 * A routing or cache failure is logged and never fails the request.
 */
export class DefaultCommuteService implements CommuteService {
  constructor(
    private readonly routing: RoutingClient,
    private readonly cache: CommuteCacheRepository,
    private readonly logger: Logger,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async commutesFor(room: Room, destinations: readonly Destination[]): Promise<Commute[]> {
    return (await this.commutesForRooms([room], destinations)).get(room.id) ?? [];
  }

  async commutesForRooms(
    rooms: readonly Room[],
    destinations: readonly Destination[],
  ): Promise<Map<string, Commute[]>> {
    if (destinations.length === 0) return new Map(rooms.map((room) => [room.id, []]));

    const wanted = rooms.flatMap((room) =>
      destinations.map((destination) => ({ room, destination })),
    );
    const pairs: Pair[] = await mapWithConcurrency(
      wanted,
      CACHE_CONCURRENCY,
      async ({ room, destination }) => ({
        room,
        destination,
        cached: await this.readCache(room.id, destinationKey(destination)),
        plan: planMetro(room.location, destination),
      }),
    );

    const misses = pairs.filter((pair) => !pair.cached);
    const origins = misses.map((pair) => pair.room.location);
    const targets = misses.map((pair) => pair.destination);
    const metro = pairs.flatMap((pair) => (pair.plan ? [{ ...pair, plan: pair.plan }] : []));
    const [road, foot, toStation, fromStation] = await Promise.all([
      this.routed("motorbike", origins, targets),
      this.routed("walking", origins, targets),
      this.routed(
        "walking",
        metro.map((pair) => pair.room.location),
        metro.map((pair) => pair.plan.board),
      ),
      this.routed(
        "walking",
        metro.map((pair) => pair.plan.alight),
        metro.map((pair) => pair.destination),
      ),
    ]);

    const entries: CachedCommute[] = [];
    const commutes = pairs.map(({ room, destination, cached, plan }) => {
      const walks: MetroWalks = plan
        ? {
            boardKm: toStation(room.location, plan.board),
            alightKm: fromStation(plan.alight, destination),
          }
        : {};
      const estimate = estimateCommute({ id: room.id, ...room.location }, destination, walks);
      if (cached) return fromCache(cached, estimate);

      const roadKm = road(room.location, destination);
      const footKm = foot(room.location, destination);
      const commute = withRouted(estimate, roadKm, footKm);
      if (roadKm !== null && footKm !== null) {
        entries.push(toCacheEntry(room.id, destinationKey(destination), commute, this.now()));
      }
      return commute;
    });
    await mapWithConcurrency(entries, CACHE_CONCURRENCY, (entry) => this.writeCache(entry));

    return new Map(
      rooms.map((room, index) => [
        room.id,
        commutes.slice(index * destinations.length, (index + 1) * destinations.length),
      ]),
    );
  }

  /** One matrix request covering every origin and target; null everywhere when it fails. */
  private async routed(
    mode: TravelMode,
    origins: readonly LatLng[],
    targets: readonly LatLng[],
  ): Promise<Distances> {
    const from = uniquePoints(origins);
    const to = uniquePoints(targets);
    if (from.length === 0) return () => null;
    try {
      const rows = await this.routing.distances(from, to, mode);
      const rowOf = new Map(from.map((point, i) => [pointKey(point), i]));
      const columnOf = new Map(to.map((point, i) => [pointKey(point), i]));
      return (a, b) =>
        rows[rowOf.get(pointKey(a)) ?? -1]?.[columnOf.get(pointKey(b)) ?? -1] ?? null;
    } catch (error) {
      this.logger.warn({ err: error, mode }, "routing failed, using estimates");
      return () => null;
    }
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
