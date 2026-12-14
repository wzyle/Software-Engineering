import type { Request, Response } from "express";
import type { AuthUser } from "../../common/require-auth.js";
import { parseOrThrow } from "../../common/validate.js";
import { roomIdParamsSchema } from "../rooms/room.schemas.js";
import type { SavedRoomService } from "./saved-room.service.js";

/** The user id comes from the session only, never from the request. */
const userId = (response: Response) => (response.locals.auth as AuthUser).userId;

export class SavedRoomController {
  constructor(private readonly service: SavedRoomService) {}

  list = async (_request: Request, response: Response): Promise<void> => {
    response.json({ items: await this.service.list(userId(response)) });
  };

  save = async (request: Request, response: Response): Promise<void> => {
    const { roomId } = parseOrThrow(roomIdParamsSchema, request.params);
    await this.service.save(userId(response), roomId);
    response.sendStatus(204);
  };

  remove = async (request: Request, response: Response): Promise<void> => {
    const { roomId } = parseOrThrow(roomIdParamsSchema, request.params);
    await this.service.remove(userId(response), roomId);
    response.sendStatus(204);
  };
}
