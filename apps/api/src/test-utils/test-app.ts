import type { Express } from "express";
import { vi } from "vitest";
import { createApp } from "../app.js";
import { createLogger } from "../common/logger.js";
import { loadConfig } from "../config/env.js";
import { createContainer } from "../container.js";
import type { Room } from "../domain/room.js";
import type { Clients } from "../infrastructure/clients/index.js";
import { StaticGeocodingClient } from "../infrastructure/clients/geocoding.client.js";
import { NoopRoutingClient, type RoutingClient } from "../infrastructure/clients/routing.client.js";
import type { CachedCommute } from "../infrastructure/repositories/commute-cache.repository.js";
import type { Repositories } from "../infrastructure/repositories/index.js";
import { createMemoryRepositories } from "../infrastructure/repositories/memory/index.js";

export interface TestAppOptions {
  rooms?: readonly Room[];
  clients?: Partial<Clients>;
  /** Routed commutes that are already saved in the cache. */
  cache?: readonly CachedCommute[];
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
    newId: () => (++counter).toString(16).padStart(24, "0"),
    now: () => new Date(Date.UTC(2026, 10, 24, 10, 0, tick++)),
  });
  const app = createApp({ logger, corsOrigins: config.corsOrigins, apiRouter });
  return { app, repositories };
}

/** A routing client that answers with a fixed road distance (km) and records its calls. */
export function routingAnswering(distanceKm: number) {
  const route = vi.fn<RoutingClient["route"]>().mockResolvedValue({ distanceKm });
  return { route } satisfies RoutingClient;
}

/** A routing client that always fails. */
export function routingFailing() {
  const route = vi.fn<RoutingClient["route"]>().mockRejectedValue(new Error("routing is down"));
  return { route } satisfies RoutingClient;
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
