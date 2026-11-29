import type { Request, Response } from "express";
import { z } from "zod";
import { parseOrThrow } from "../../common/validate.js";
import type { PlaceService } from "./place.service.js";

const suggestQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
  /** "true" for a search the user asked for: OpenStreetMap is then searched too. */
  external: z.enum(["true", "false"]).optional(),
});

export class PlaceController {
  constructor(private readonly service: PlaceService) {}

  suggest = async (request: Request, response: Response): Promise<void> => {
    const { q, external } = parseOrThrow(suggestQuerySchema, request.query);
    response.json(await this.service.suggest(q, external === "true"));
  };
}
