export type ErrorCode =
  "VALIDATION_ERROR" | "NOT_FOUND" | "UNPROCESSABLE_ENTITY" | "INTERNAL_ERROR";

/** An error the API deliberately returns to the client with a contract error body. */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;

  constructor(status: number, code: ErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }

  static validation(message: string): AppError {
    return new AppError(400, "VALIDATION_ERROR", message);
  }

  static notFound(message: string): AppError {
    return new AppError(404, "NOT_FOUND", message);
  }

  static unprocessable(message: string): AppError {
    return new AppError(422, "UNPROCESSABLE_ENTITY", message);
  }
}

export interface ErrorBody {
  error: { code: ErrorCode; message: string };
}

export function toErrorBody(code: ErrorCode, message: string): ErrorBody {
  return { error: { code, message } };
}
