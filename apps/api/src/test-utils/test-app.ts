import type { Express } from "express";
import { vi } from "vitest";
import { createApp } from "../app.js";
import { createLogger } from "../common/logger.js";
import type { ResolveSession } from "../common/require-auth.js";
import { loadConfig } from "../config/env.js";
import { createContainer } from "../container.js";
import type { Room } from "../domain/room.js";
import type { Clients } from "../infrastructure/clients/index.js";
import type { ListingPhotos } from "../modules/listings/listing-photos.js";
import { StaticGeocodingClient } from "../infrastructure/clients/geocoding.client.js";
import {
  NoopRoutingClient,
  type RoutingClient,
  type TravelMode,
} from "../infrastructure/clients/routing.client.js";
import type { CachedCommute } from "../infrastructure/repositories/commute-cache.repository.js";
import type { Repositories } from "../infrastructure/repositories/index.js";
import { createMemoryRepositories } from "../infrastructure/repositories/memory/index.js";

export interface TestAppOptions {
  now?: () => Date;
  rooms?: readonly Room[];
  clients?: Partial<Clients>;
  cache?: readonly CachedCommute[];
  resolveSession?: ResolveSession;
  listingPhotos?: ListingPhotos;
}

export interface TestApp {
  app: Express;
  repositories: Repositories;
}

/** The real app wired with in-memory repositories and offline clients, for end-to-end tests. */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const config = loadConfig({});
  const logger = createLogger("silent");
  const repositories = createMemoryRepositories(options.rooms);
  for (const entry of options.cache ?? []) await repositories.commuteCache.save(entry);

  const clients: Clients = {
    gemini: undefined,
    routing: new NoopRoutingClient(),
    remoteGeocoding: undefined,
    staticGeocoding: new StaticGeocodingClient(),
    ...options.clients,
  };
  let counter = 0;
  let tick = 0;
  const { apiRouter } = createContainer({
    config,
    logger,
    repositories,
    clients,
    resolveSession: options.resolveSession,
    listingPhotos: options.listingPhotos,
    newId: () => (++counter).toString(16).padStart(24, "0"),
    now: options.now ?? (() => new Date(Date.UTC(2026, 10, 24, 10, 0, tick++))),
  });
  const app = createApp({ logger, corsOrigins: config.corsOrigins, apiRouter });
  return { app, repositories };
}

/** A routing client that answers every pair with one road distance (km) and records its calls. */
export function routingAnswering(distanceKm: number, footKm: number = distanceKm) {
  const km = (mode: TravelMode) => (mode === "walking" ? footKm : distanceKm);
  const route = vi.fn<RoutingClient["route"]>(async (from, to, mode) => ({
    distanceKm: km(mode),
    durationMin: 10,
    geometry: [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
  }));
  const distances = vi.fn<RoutingClient["distances"]>(async (origins, targets, mode) =>
    origins.map(() => targets.map(() => km(mode))),
  );
  return { route, distances } satisfies RoutingClient;
}

/** A routing client that always fails. */
export function routingFailing() {
  const down = new Error("routing is down");
  const route = vi.fn<RoutingClient["route"]>().mockRejectedValue(down);
  const distances = vi.fn<RoutingClient["distances"]>().mockRejectedValue(down);
  return { route, distances } satisfies RoutingClient;
}

export const IMPORTANCE_MEDIUM = {
  budget: "medium",
  commute: "medium",
  quiet: "medium",
  traffic: "medium",
} as const;

/** Real places of the prototype, for tests that use the 12 sample rooms. */
export const KINH_TE = {
  name: "ĐH Kinh tế TP.HCM",
  address: "59C Nguyễn Đình Chiểu, Quận 3",
  lat: 10.7835,
  lng: 106.695,
  priority: 2,
};

export const BITEXCO = {
  name: "Tòa nhà Bitexco (Q.1)",
  address: "2 Hải Triều, Bến Nghé, Quận 1",
  lat: 10.7716,
  lng: 106.7044,
  priority: 1,
};
