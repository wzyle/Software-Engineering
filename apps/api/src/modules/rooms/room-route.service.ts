import { AppError } from "../../common/errors.js";
import type { Logger } from "../../common/logger.js";
import type { CommuteSource } from "../../domain/commute.js";
import type { LatLng } from "../../domain/room.js";
import type {
  RoutePoint,
  RoutingClient,
  TravelMode,
} from "../../infrastructure/clients/routing.client.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";
import { estimateRoadKm, motorbikeMinutes, walkingMinutes } from "../commute/estimator.js";
import { isInsideHcm } from "../searches/destination-rules.js";

export interface RoomRouteResponse {
  distanceKm: number;
  /** Computed from the distance with Homie's speeds, like the commute times */
  minutes: number;
  /** "estimate": no routed answer; the geometry is then the straight line */
  source: CommuteSource;
  geometry: RoutePoint[];
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const minutesFor = (mode: TravelMode, km: number) =>
  mode === "walking" ? walkingMinutes(km) : motorbikeMinutes(km);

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
  async getRoute(roomId: string, to: LatLng, mode: TravelMode): Promise<RoomRouteResponse> {
    const room = await this.rooms.findById(roomId);
    if (!room || room.status === "REMOVED") throw AppError.notFound(`Room not found: ${roomId}`);
    if (room.status === "RENTED") throw AppError.roomRented(`Room is rented: ${roomId}`);
    if (!isInsideHcm(to)) {
      throw AppError.unprocessable("The destination is outside Ho Chi Minh City");
    }

    try {
      const route = await this.routing.route(room.location, to, mode);
      if (route) {
        return {
          distanceKm: round1(route.distanceKm),
          minutes: minutesFor(mode, route.distanceKm),
          source: "routing",
          geometry: route.geometry,
        };
      }
    } catch (error) {
      this.logger.warn({ err: error, roomId, mode }, "routing failed, using the straight line");
    }

    const km = estimateRoadKm(room.location, to);
    return {
      distanceKm: round1(km),
      minutes: minutesFor(mode, km),
      source: "estimate",
      geometry: [
        [room.location.lat, room.location.lng],
        [to.lat, to.lng],
      ],
    };
  }
}
