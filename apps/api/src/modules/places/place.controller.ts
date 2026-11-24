import type { Request, Response } from "express";
import { z } from "zod";
import { parseOrThrow } from "../../common/validate.js";
import type { PlaceService } from "./place.service.js";

const suggestQuerySchema = z.object({ q: z.string().trim().min(1).max(200) });

export class PlaceController {
  constructor(private readonly service: PlaceService) {}

  suggest = async (request: Request, response: Response): Promise<void> => {
    const { q } = parseOrThrow(suggestQuerySchema, request.query);
    response.json(await this.service.suggest(q));
  };
}
