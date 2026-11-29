import type { Logger } from "./common/logger.js";
import { resolveDemoTarget } from "./config/demo-target.js";
import { loadConfig, type AppConfig } from "./config/env.js";
import type { Repositories } from "./infrastructure/repositories/index.js";
import { createMemoryRepositories } from "./infrastructure/repositories/memory/index.js";

export interface DataLayer {
  repositories: Repositories;
  /** What is really in use, which differs from the configuration after a fallback. */
  dataSource: "memory" | "mongo";
  close: () => Promise<void>;
}

export interface StartupConfig {
  config: AppConfig;
  /** Why MongoDB cannot be used although it was asked for. */
  fallbackReason: string | undefined;
}

/**
 * Turns the environment (and the --demo flag) into a configuration. A missing or unusable MongoDB
 * setting does not stop the API: it starts on the in-memory sample data and says why.
 */
export function resolveStartupConfig(env: NodeJS.ProcessEnv, demo: boolean): StartupConfig {
  const memory = (reason: string): StartupConfig => ({
    config: loadConfig({ ...env, DATA_SOURCE: "memory" }),
    fallbackReason: reason,
  });
  if (demo) {
    const target = resolveDemoTarget(env);
    if (!target.ok) return memory(target.reason);
    return {
      config: loadConfig({
        ...env,
        DATA_SOURCE: "mongo",
        MONGODB_DB_NAME: target.dbName,
        MONGODB_URI: target.uri,
      }),
      fallbackReason: undefined,
    };
  }
  if (env.DATA_SOURCE?.trim() === "mongo" && !env.MONGODB_URI?.trim()) {
    return memory("MONGODB_URI is required when DATA_SOURCE=mongo.");
  }
  return { config: loadConfig(env), fallbackReason: undefined };
}

export type MongoOpener = (config: AppConfig, logger: Logger) => Promise<DataLayer>;

/** Connects, checks the target and prepares indexes. MongoDB code is only loaded when used. */
export const openMongo: MongoOpener = async (config, logger) => {
  const { HM29_DB_NAME } = await import("./data/seed/hm29.seed.js");
  const { connectMongo, initializeMongo, describeMongoError } =
    await import("./infrastructure/db/connection.js");
  const { assertFixtureRoomsOnly, SeedTargetError, seedPrototypeIfEmpty } =
    await import("./infrastructure/db/seed.js");
  const { createMongoRepositories } = await import("./infrastructure/repositories/mongo/index.js");
  if (!config.mongoUri) throw new Error("MONGODB_URI is required when DATA_SOURCE=mongo.");

  const mongo = await connectMongo(config.mongoUri, config.mongoDbName);
  try {
    if (config.mongoDbName === HM29_DB_NAME) await assertFixtureRoomsOnly(mongo.models);
    await initializeMongo(mongo.models);
    if (await seedPrototypeIfEmpty(mongo.models)) {
      logger.info("seeded the database with the sample rooms (rooms collection was empty)");
    }
  } catch (error) {
    await mongo.close();
    if (error instanceof SeedTargetError) throw error;
    throw new Error(
      `Could not initialize MongoDB collections, indexes or sample data. ${describeMongoError(error)}`,
    );
  }
  logger.info(`connected to MongoDB, database ${config.mongoDbName}`);
  return {
    repositories: createMongoRepositories(mongo.models),
    dataSource: "mongo",
    close: mongo.close,
  };
};

function memoryLayer(): DataLayer {
  return {
    repositories: createMemoryRepositories(),
    dataSource: "memory",
    close: async () => undefined,
  };
}

function warnFallback(logger: Logger, reason: string): void {
  logger.warn(
    `MONGODB IS NOT IN USE: ${reason} The API runs on the in-memory sample data ` +
      "(112 available rooms, nothing is saved after a restart).",
  );
}

/**
 * Memory needs nothing. When MongoDB cannot be reached the API keeps running on memory, except
 * for a seed-target mistake, which must stop the start.
 */
export async function createDataLayer(
  startup: StartupConfig,
  logger: Logger,
  open: MongoOpener = openMongo,
): Promise<DataLayer> {
  if (startup.fallbackReason) {
    warnFallback(logger, startup.fallbackReason);
    return memoryLayer();
  }
  if (startup.config.dataSource !== "mongo") return memoryLayer();
  try {
    return await open(startup.config, logger);
  } catch (error) {
    if (error instanceof Error && error.name === "SeedTargetError") throw error;
    warnFallback(logger, error instanceof Error ? error.message : String(error));
    return memoryLayer();
  }
}
