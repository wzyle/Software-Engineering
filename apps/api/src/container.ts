import { AuthService } from "./modules/auth/auth.service.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { NearbyService } from "./modules/rooms/nearby.service.js";
import { Router } from "express";
import { newId as defaultNewId } from "./common/ids.js";
import type { Logger } from "./common/logger.js";
import { requireAuth, type ResolveSession } from "./common/require-auth.js";
import { createClients, type Clients } from "./infrastructure/clients/index.js";
import type { Repositories } from "./infrastructure/repositories/index.js";
import type { AppConfig } from "./config/env.js";
import { DefaultCommuteService } from "./modules/commute/commute.service.js";
import { CloudinaryListingPhotos, type ListingPhotos } from "./modules/listings/listing-photos.js";
import { createListingRouter } from "./modules/listings/listing.routes.js";
import { ListingService } from "./modules/listings/listing.service.js";
import { GeminiQueryParser, LoggedRuleQueryParser } from "./modules/nlp/gemini-parser.js";
import { RuleBasedQueryParser } from "./modules/nlp/rule-based-parser.js";
import { PlaceController } from "./modules/places/place.controller.js";
import { createPlaceRouter } from "./modules/places/place.routes.js";
import { PlaceService } from "./modules/places/place.service.js";
import { GeminiCompareExplainer, NoopCompareExplainer } from "./modules/rooms/compare-explainer.js";
import { ReportController } from "./modules/reports/report.controller.js";
import { createReportRouter } from "./modules/reports/report.routes.js";
import { ReportService } from "./modules/reports/report.service.js";
import { RoomRouteService } from "./modules/rooms/room-route.service.js";
import { RoomController } from "./modules/rooms/room.controller.js";
import { createRoomRouter } from "./modules/rooms/room.routes.js";
import { RoomService } from "./modules/rooms/room.service.js";
import { SavedRoomController } from "./modules/saved-rooms/saved-room.controller.js";
import { createSavedRoomRouter } from "./modules/saved-rooms/saved-room.routes.js";
import { SavedRoomService } from "./modules/saved-rooms/saved-room.service.js";
import { RoomScorer } from "./modules/scoring/room-scorer.js";
import { SearchController } from "./modules/searches/search.controller.js";
import { createSearchRouter } from "./modules/searches/search.routes.js";
import { SearchService } from "./modules/searches/search.service.js";

export interface ContainerOptions {
  config: AppConfig;
  logger: Logger;
  repositories: Repositories;
  clients?: Clients;
  listingPhotos?: ListingPhotos;
  newId?: () => string;
  now?: () => Date;
  /** Turns a bearer token into a user. Defaults to the account service. */
  resolveSession?: ResolveSession;
}

/** The composition root: the only place that knows which implementation backs each interface. */
export function createContainer(options: ContainerOptions) {
  const { config, logger, repositories } = options;
  const clients = options.clients ?? createClients(config, logger);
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
  const parser = clients.gemini
    ? new GeminiQueryParser(clients.gemini, rules, logger)
    : new LoggedRuleQueryParser(rules, logger);

  const searchService = new SearchService({
    rooms: repositories.rooms,
    searches: repositories.searches,
    scorer,
    commute,
    parser,
    newId,
    now,
  });

  const explainer = clients.gemini
    ? new GeminiCompareExplainer(clients.gemini, logger)
    : new NoopCompareExplainer();
  const roomService = new RoomService({
    rooms: repositories.rooms,
    searches: repositories.searches,
    scorer,
    explainer,
  });

  const placeService = new PlaceService(
    clients.staticGeocoding,
    clients.remoteGeocoding,
    logger,
    clients.openGeocoding,
  );

  const apiRouter = Router();
  const auth = new AuthService(repositories.accounts, newId, now);
  const resolveSession = options.resolveSession ?? auth.resolveSession;
  apiRouter.use("/auth", createAuthRouter(auth));
  const nearby = new NearbyService(roomService, clients.nearby, now);
  const roomRoutes = new RoomRouteService(repositories.rooms, clients.routing, logger);
  apiRouter.use(
    createRoomRouter(new RoomController(roomService, nearby, roomRoutes), resolveSession),
  );
  apiRouter.use(createPlaceRouter(new PlaceController(placeService)));
  apiRouter.use(createSearchRouter(new SearchController(searchService)));
  const listingPhotos =
    options.listingPhotos ??
    (config.cloudinary ? new CloudinaryListingPhotos(config.cloudinary) : undefined);
  const listingService = new ListingService(
    repositories.listings,
    repositories.rooms,
    placeService,
    listingPhotos,
    newId,
    now,
  );
  apiRouter.use(
    createListingRouter(listingService, requireAuth(resolveSession, "LISTING_PROVIDER")),
  );
  const savedRooms = new SavedRoomService(repositories.savedRooms, repositories.rooms, now);
  const seekerOnly = requireAuth(resolveSession, "ROOM_SEEKER");
  apiRouter.use(createSavedRoomRouter(new SavedRoomController(savedRooms), seekerOnly));
  const reports = new ReportService(repositories.reports, repositories.rooms, newId, now);
  apiRouter.use(createReportRouter(new ReportController(reports), seekerOnly));
  return { apiRouter, resolveSession };
}
