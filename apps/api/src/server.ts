import { Router } from "express";
import { createApp } from "./app.js";
import { createLogger } from "./common/logger.js";
import { ConfigError, loadConfig } from "./config/env.js";

function main(): void {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }

  const logger = createLogger(config.logLevel);
  const app = createApp({
    logger,
    corsOrigins: config.corsOrigins,
    apiRouter: Router(),
  });

  app.listen(config.port, config.host).once("listening", () => {
    logger.info(`Homie API listening at http://${config.host}:${config.port}`);
  });
}

main();
