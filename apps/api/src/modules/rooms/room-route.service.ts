import { AppError } from "../../common/errors.js";
import type { Logger } from "../../common/logger.js";
import type { CommuteSource } from "../../domain/commute.js";
import type { LatLng, Room } from "../../domain/room.js";
import type {
  RoutePoint,
  RoutingClient,
  TravelMode,
} from "../../infrastructure/clients/routing.client.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import {
  estimateRoadKm,
  metroTimes,
  motorbikeMinutes,
  walkingMinutes,
} from "../commute/estimator.js";
import { planMetro, rideKm, stationsOfRide } from "../commute/metro.js";
import { isInsideHcm } from "../searches/destination-rules.js";

export type RouteMode = TravelMode | "metro";

export interface RouteEnd {
  /** The room title or the station as "Ga <name>"; null for the destination */
  name: string | null;
  lat: number;
  lng: number;
}

export interface RouteLeg {
  type: "walk" | "train";
  from: RouteEnd;
  to: RouteEnd;
  /** The legs add up to the minutes of the route; the train leg includes the wait. */
  minutes: number;
  geometry: RoutePoint[];
}

export interface RoomRouteResponse {
  distanceKm: number;
  /** Computed from the distance with Homie's speeds, like the commute times */
  minutes: number;
  /** "estimate": no routed answer; the geometry is then the straight line */
  source: CommuteSource;
  geometry: RoutePoint[];
  /** Only for mode=metro: walk, train, walk */
  legs?: RouteLeg[];
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const minutesFor = (mode: TravelMode, km: number) =>
  mode === "walking" ? walkingMinutes(km) : motorbikeMinutes(km);
const straightLine = (from: LatLng, to: LatLng): RoutePoint[] => [
  [from.lat, from.lng],
  [to.lat, to.lng],
];

/** The way from one room to one destination, for drawing it on a map. Nothing is cached. */
export class RoomRouteService {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly routing: RoutingClient,
    private readonly logger: Logger,
  ) {}

  /**
   * 404 when the room is unknown or REMOVED, 410 when it is RENTED, 422 for a destination outside
   * Ho Chi Minh City. A routing failure is not an error: the answer is then an estimate.
   */
  async getRoute(roomId: string, to: LatLng, mode: RouteMode): Promise<RoomRouteResponse> {
    const room = await this.rooms.findById(roomId);
    if (!room || room.status === "REMOVED") throw AppError.notFound(`Room not found: ${roomId}`);
    if (room.status === "RENTED") throw AppError.roomRented(`Room is rented: ${roomId}`);
    if (!isInsideHcm(to)) {
      throw AppError.unprocessable("The destination is outside Ho Chi Minh City");
    }

    if (mode === "metro") return this.metroRoute(room, to);

    const route = await this.routed(roomId, room.location, to, mode);
    if (route) {
      return {
        distanceKm: round1(route.distanceKm),
        minutes: minutesFor(mode, route.distanceKm),
        source: "routing",
        geometry: route.geometry,
      };
    }

    const km = estimateRoadKm(room.location, to);
    return {
      distanceKm: round1(km),
      minutes: minutesFor(mode, km),
      source: "estimate",
      geometry: straightLine(room.location, to),
    };
  }

  /** The routed answer, or null when there is none; a failure is logged, never thrown. */
  private async routed(roomId: string, from: LatLng, to: LatLng, mode: TravelMode) {
    try {
      return await this.routing.route(from, to, mode);
    } catch (error) {
      this.logger.warn({ err: error, roomId, mode }, "routing failed, using the straight line");
      return null;
    }
  }

  /**
   * The same Metro plan and formula as the commute. The two walks use the foot route when there is
   * one, otherwise a straight line; the train follows the stations. Always an estimate.
   */
  private async metroRoute(room: Room, to: LatLng): Promise<RoomRouteResponse> {
    const plan = planMetro(room.location, to);
    if (!plan) {
      throw AppError.metroNotAvailable(
        "No Metro trip for this pair: each end must be within 1.3 km of a station, and the two stations must differ",
      );
    }
    const [toStation, fromStation] = await Promise.all([
      this.routed(room.id, room.location, plan.board, "walking"),
      this.routed(room.id, plan.alight, to, "walking"),
    ]);
    const times = metroTimes(room.location, to, plan, {
      boardKm: toStation?.distanceKm,
      alightKm: fromStation?.distanceKm,
    });
    const station = ({ name, lat, lng }: { name: string } & LatLng): RouteEnd => ({
      name: `Ga ${name}`,
      lat,
      lng,
    });
    const legs: RouteLeg[] = [
      {
        type: "walk",
        from: { name: room.title, lat: room.location.lat, lng: room.location.lng },
        to: station(plan.board),
        minutes: times.walkTo,
        geometry: toStation?.geometry ?? straightLine(room.location, plan.board),
      },
      {
        type: "train",
        from: station(plan.board),
        to: station(plan.alight),
        minutes: times.train,
        geometry: stationsOfRide(plan).map(({ lat, lng }): RoutePoint => [lat, lng]),
      },
      {
        type: "walk",
        from: station(plan.alight),
        to: { name: null, lat: to.lat, lng: to.lng },
        minutes: times.walkFrom,
        geometry: fromStation?.geometry ?? straightLine(plan.alight, to),
      },
    ];
    return {
      distanceKm: round1(times.boardKm + rideKm(plan) + times.alightKm),
      minutes: times.total,
      source: "estimate",
      geometry: legs.flatMap((leg) => leg.geometry),
      legs,
    };
  }
}
