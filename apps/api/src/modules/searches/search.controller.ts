import type { Request, Response } from "express";
import { parseOrThrow } from "../../common/validate.js";
import type { SearchService } from "./search.service.js";
import {
  createSearchSchema,
  replaceDestinationsSchema,
  searchIdParamsSchema,
} from "./search.schemas.js";

export class SearchController {
  constructor(private readonly service: SearchService) {}

  create = async (request: Request, response: Response): Promise<void> => {
    const input = parseOrThrow(createSearchSchema, request.body);
    response.status(201).json(await this.service.create(input));
  };

  get = async (request: Request, response: Response): Promise<void> => {
    const { searchId } = parseOrThrow(searchIdParamsSchema, request.params);
    response.json(await this.service.get(searchId));
  };

  replaceDestinations = async (request: Request, response: Response): Promise<void> => {
    const { searchId } = parseOrThrow(searchIdParamsSchema, request.params);
    const { destinations } = parseOrThrow(replaceDestinationsSchema, request.body);
    response.json(await this.service.replaceDestinations(searchId, destinations));
  };
}
