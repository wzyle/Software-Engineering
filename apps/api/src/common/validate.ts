import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError } from "./errors.js";

/** Validates `data` against the schema or throws a 400 AppError listing every problem. */
export function parseOrThrow<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const message = result.error.issues
    .map((issue) =>
      issue.path.length > 0 ? `${issue.path.join(".")}: ${issue.message}` : issue.message,
    )
    .join("; ");
  throw AppError.validation(message);
}

/** Middleware that validates the JSON body and replaces it with the parsed value. */
export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (request, _response, next) => {
    try {
      request.body = parseOrThrow(schema, request.body);
      next();
    } catch (error) {
      next(error);
    }
  };
}
