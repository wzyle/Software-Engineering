import { createApp } from "./app.js";
import { createLogger } from "./common/logger.js";
import { ConfigError } from "./config/env.js";
import { createContainer } from "./container.js";
import { createDataLayer, resolveStartupConfig, type StartupConfig } from "./data-layer.js";

async function main(): Promise<void> {
  let startup: StartupConfig;
  try {
    startup = resolveStartupConfig(process.env, process.argv.includes("--demo"));
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }

  const { config } = startup;
  const logger = createLogger(config.logLevel);
  const data = await createDataLayer(startup, logger);
  if (
    process.env.NODE_ENV === "production" &&
    process.env.DATA_SOURCE?.trim() === "mongo" &&
    data.dataSource !== "mongo"
  ) {
    throw new Error(
      "MongoDB is required in production. Check the database configuration and access.",
    );
  }
  // A connection lost later must not end the process; requests answer 500 until it is back.
  process.on("unhandledRejection", (reason) =>
    logger.error({ err: reason }, "unhandled rejection"),
  );
  const { apiRouter } = createContainer({ config, logger, repositories: data.repositories });
  const app = createApp({
    logger,
    corsOrigins: config.corsOrigins,
    apiRouter,
    dataSource: data.dataSource,
  });

  const server = app.listen(config.port, config.host);
  server.once("listening", () => {
    logger.info(
      `Homie API listening at http://${config.host}:${config.port} (data source: ${data.dataSource})`,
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
  if (process.env.NODE_V8_COVERAGE) {
    process.stdin.resume();
    process.stdin.once("end", () => shutdown("STDIN"));
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Failed to start the API: ${message}`);
  process.exit(1);
});
