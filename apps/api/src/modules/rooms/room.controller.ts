import type { NearbyService } from "./nearby.service.js";
import type { Request, Response } from "express";
import { parseOrThrow } from "../../common/validate.js";
import type { RoomRouteService } from "./room-route.service.js";
import {
  compareBodySchema,
  roomDetailsQuerySchema,
  roomIdParamsSchema,
  roomRouteQuerySchema,
} from "./room.schemas.js";
import type { RoomService } from "./room.service.js";
import type { AuthUser } from "../../common/require-auth.js";

export class RoomController {
  constructor(
    private readonly service: RoomService,
    private readonly nearbyService: NearbyService,
    private readonly routes: RoomRouteService,
  ) {}

  nearby = async (request: Request, response: Response) => {
    const { roomId } = parseOrThrow(roomIdParamsSchema, request.params);
    response.json(await this.nearbyService.forRoom(roomId));
  };

  route = async (request: Request, response: Response): Promise<void> => {
    const { roomId } = parseOrThrow(roomIdParamsSchema, request.params);
    const { lat, lng, mode } = parseOrThrow(roomRouteQuerySchema, request.query);
    response.json(await this.routes.getRoute(roomId, { lat, lng }, mode));
  };

  details = async (request: Request, response: Response): Promise<void> => {
    const { roomId } = parseOrThrow(roomIdParamsSchema, request.params);
    const { searchId } = parseOrThrow(roomDetailsQuerySchema, request.query);
    response.json(await this.service.getDetails(roomId, searchId));
  };

  compare = async (request: Request, response: Response): Promise<void> => {
    const input = parseOrThrow(compareBodySchema, request.body);
    response.json(await this.service.compare(input));
  };

  myListings = async (_request: Request, response: Response): Promise<void> => {
    const auth = response.locals.auth as AuthUser;
    response.json(await this.service.listProviderListings(auth.userId));
  };

  removeListing = async (request: Request, response: Response): Promise<void> => {
    const auth = response.locals.auth as AuthUser;
    const { roomId } = parseOrThrow(roomIdParamsSchema, request.params);
    await this.service.removeProviderListing(roomId, auth.userId);
    response.status(204).end();
  };
}
