import type { Express } from "express";
import { createApp } from "../app.js";
import { createLogger } from "../common/logger.js";
import { loadConfig } from "../config/env.js";
import { createContainer } from "../container.js";
import type { Repositories } from "../infrastructure/repositories/index.js";
import type { Room } from "../domain/room.js";
import type { Clients } from "../infrastructure/clients/index.js";
import { NoopRoutingClient } from "../infrastructure/clients/routing.client.js";
import { StaticGeocodingClient } from "../infrastructure/clients/geocoding.client.js";
import { createMemoryRepositories } from "../infrastructure/repositories/memory/index.js";

export interface TestAppOptions {
  rooms?: readonly Room[];
  clients?: Partial<Clients>;
}

/** The real app wired with in-memory repositories and offline clients, for end-to-end tests. */
export function createTestApp(options: TestAppOptions = {}): {
  app: Express;
  repositories: Repositories;
} {
  const config = loadConfig({});
  const logger = createLogger("silent");
  const repositories = createMemoryRepositories(options.rooms);
  const clients: Clients = {
    gemini: undefined,
    routing: new NoopRoutingClient(),
    remoteGeocoding: undefined,
    staticGeocoding: new StaticGeocodingClient(),
    ...options.clients,
  };
  let counter = 0;
  const { apiRouter } = createContainer({
    config,
    logger,
    repositories,
    clients,
    newId: () => `search-${++counter}`,
    now: () => new Date("2026-11-24T10:00:00.000Z"),
  });
  const app = createApp({ logger, corsOrigins: config.corsOrigins, apiRouter });
  return { app, repositories };
}

export const IMPORTANCE_MEDIUM = {
  budget: "medium",
  commute: "medium",
  quiet: "medium",
  traffic: "medium",
} as const;

export const BACH_KHOA = {
  name: "ĐH Bách Khoa",
  address: "268 Lý Thường Kiệt, Quận 10",
  lat: 10.7721,
  lng: 106.6604,
  priority: 3,
};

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
