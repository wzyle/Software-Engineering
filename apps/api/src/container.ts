import { Router } from "express";
import { newId as defaultNewId } from "./common/ids.js";
import type { Logger } from "./common/logger.js";
import { createClients, type Clients } from "./infrastructure/clients/index.js";
import type { Repositories } from "./infrastructure/repositories/index.js";
import type { AppConfig } from "./config/env.js";
import { DefaultCommuteService } from "./modules/commute/commute.service.js";
import { GeminiQueryParser } from "./modules/nlp/gemini-parser.js";
import { RuleBasedQueryParser } from "./modules/nlp/rule-based-parser.js";
import { PlaceController } from "./modules/places/place.controller.js";
import { createPlaceRouter } from "./modules/places/place.routes.js";
import { PlaceService } from "./modules/places/place.service.js";
import {
  GeminiCompareExplainer,
  TemplateCompareExplainer,
} from "./modules/rooms/compare-explainer.js";
import { RoomController } from "./modules/rooms/room.controller.js";
import { createRoomRouter } from "./modules/rooms/room.routes.js";
import { RoomService } from "./modules/rooms/room.service.js";
import { RoomScorer } from "./modules/scoring/room-scorer.js";
import { SearchController } from "./modules/searches/search.controller.js";
import { createSearchRouter } from "./modules/searches/search.routes.js";
import { SearchService } from "./modules/searches/search.service.js";

export interface ContainerOptions {
  config: AppConfig;
  logger: Logger;
  repositories: Repositories;
  /** Defaults to the clients described by the config. Tests pass fakes. */
  clients?: Clients;
  newId?: () => string;
  now?: () => Date;
}

/** The composition root: the only place that knows which implementation backs each interface. */
export function createContainer(options: ContainerOptions): { apiRouter: Router } {
  const { config, logger, repositories } = options;
  const clients = options.clients ?? createClients(config);
  const newId = options.newId ?? defaultNewId;
  const now = options.now ?? (() => new Date());

  const commute = new DefaultCommuteService(
    clients.routing,
    repositories.commuteCache,
    logger,
    now,
  );
  const scorer = new RoomScorer(commute);

  const rules = new RuleBasedQueryParser();
  const parser = clients.gemini ? new GeminiQueryParser(clients.gemini, rules, logger) : rules;

  const searchService = new SearchService({
    rooms: repositories.rooms,
    searches: repositories.searches,
    scorer,
    commute,
    parser,
    newId,
    now,
  });

  const templateExplainer = new TemplateCompareExplainer();
  const explainer = clients.gemini
    ? new GeminiCompareExplainer(clients.gemini, templateExplainer, logger)
    : templateExplainer;
  const roomService = new RoomService({
    rooms: repositories.rooms,
    searches: repositories.searches,
    scorer,
    explainer,
  });

  const placeService = new PlaceService(clients.staticGeocoding, clients.remoteGeocoding, logger);

  const apiRouter = Router();
  apiRouter.use(createRoomRouter(new RoomController(roomService)));
  apiRouter.use(createPlaceRouter(new PlaceController(placeService)));
  apiRouter.use(createSearchRouter(new SearchController(searchService)));
  return { apiRouter };
}
