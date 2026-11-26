import { createApp } from "./app.js";
import { createLogger } from "./common/logger.js";
import { ConfigError, loadConfig, type AppConfig } from "./config/env.js";
import { createContainer } from "./container.js";
import type { Repositories } from "./infrastructure/repositories/index.js";
import { createMemoryRepositories } from "./infrastructure/repositories/memory/index.js";

interface DataLayer {
  repositories: Repositories;
  close: () => Promise<void>;
}

/** Memory needs nothing; MongoDB is only imported and connected when DATA_SOURCE=mongo. */
async function createDataLayer(
  config: AppConfig,
  logger: ReturnType<typeof createLogger>,
): Promise<DataLayer> {
  if (config.dataSource === "mongo") {
    if (!config.mongoUri) throw new ConfigError("MONGODB_URI is required when DATA_SOURCE=mongo");
    const { HM29_DB_NAME } = await import("./data/seed/hm29.seed.js");
    const { connectMongo, initializeMongo } = await import("./infrastructure/db/connection.js");
    const { assertFixtureRoomsOnly, SeedTargetError, seedPrototypeIfEmpty } =
      await import("./infrastructure/db/seed.js");
    const { createMongoRepositories } =
      await import("./infrastructure/repositories/mongo/index.js");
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
      throw new Error("Could not initialize MongoDB collections, indexes or prototype data.");
    }
    logger.info("connected to MongoDB");
    return { repositories: createMongoRepositories(mongo.models), close: mongo.close };
  }
  return { repositories: createMemoryRepositories(), close: async () => undefined };
}

async function main(): Promise<void> {
  let config: AppConfig;
  try {
    const demo = process.argv.includes("--demo");
    const demoUri = process.env.HOMIE_DEMO_MONGODB_URI;
    if (demo && !demoUri?.startsWith("mongodb+srv://homie_demo:")) {
      throw new ConfigError("Set HOMIE_DEMO_MONGODB_URI for homie_demo in apps/api/.env.");
    }
    config = loadConfig(
      demo
        ? { ...process.env, DATA_SOURCE: "mongo", MONGODB_DB_NAME: "homie", MONGODB_URI: demoUri }
        : process.env,
    );
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }

  const logger = createLogger(config.logLevel);
  const data = await createDataLayer(config, logger);
  const { apiRouter } = createContainer({ config, logger, repositories: data.repositories });
  const app = createApp({ logger, corsOrigins: config.corsOrigins, apiRouter });

  const server = app.listen(config.port, config.host);
  server.once("listening", () => {
    logger.info(
      `Homie API listening at http://${config.host}:${config.port} (data source: ${config.dataSource})`,
    );
  });

  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    server.close(() => {
      data.close().finally(() => process.exit(0));
    });
  };
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Failed to start the API: ${message}`);
  process.exit(1);
});
