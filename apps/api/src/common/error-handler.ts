import type { ErrorRequestHandler, RequestHandler } from "express";
import type { Logger } from "pino";
import { AppError, toErrorBody } from "./errors.js";

export const notFoundHandler: RequestHandler = (request, _response, next) => {
  next(AppError.notFound(`Route not found: ${request.method} ${request.path}`));
};

interface BodyParserError {
  type: string;
  status?: number;
}

function isBodyParserError(error: unknown): error is BodyParserError {
  return (
    typeof error === "object" && error !== null && "type" in error && typeof error.type === "string"
  );
}

/** Maps every error to the contract body. Never exposes stack traces or internals. */
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    if (error instanceof AppError) {
      response.status(error.status).json(toErrorBody(error.code, error.message));
      return;
    }
    if (isBodyParserError(error)) {
      if (error.type === "entity.parse.failed") {
        response
          .status(400)
          .json(toErrorBody("VALIDATION_ERROR", "Request body is not valid JSON"));
        return;
      }
      if (error.type === "entity.too.large") {
        response.status(400).json(toErrorBody("VALIDATION_ERROR", "Request body is too large"));
        return;
      }
    }
    logger.error({ err: error }, "unhandled error");
    response.status(500).json(toErrorBody("INTERNAL_ERROR", "Internal server error"));
  };
}
