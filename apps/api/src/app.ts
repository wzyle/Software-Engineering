import cors from "cors";
import express, { type Express, type Router } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { createErrorHandler, notFoundHandler } from "./common/error-handler.js";
import type { Logger } from "./common/logger.js";

export interface AppDependencies {
  logger: Logger;
  corsOrigins: string[];
  /** Router mounted under /api/v1. */
  apiRouter: Router;
}

const BODY_LIMIT = "100kb";

/** Builds the Express app without listening, so tests can drive it with supertest. */
export function createApp({ logger, corsOrigins, apiRouter }: AppDependencies): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(pinoHttp({ logger }));
  app.use(helmet());
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: BODY_LIMIT }));

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });
  app.use("/api/v1", apiRouter);

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
