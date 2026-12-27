export type ErrorCode =
  | "INVALID_CREDENTIALS"
  | "EMAIL_IN_USE"
  | "NEARBY_UNAVAILABLE"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "ROOM_RENTED"
  | "UNPROCESSABLE_ENTITY"
  | "QUERY_NOT_UNDERSTOOD"
  | "METRO_NOT_AVAILABLE"
  | "INVALID_CREDENTIALS"
  | "EMAIL_IN_USE"
  | "DUPLICATE_REPORT"
  | "REPORT_LIMIT"
  | "LOCATION_UNRESOLVED"
  | "UPLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "INTERNAL_ERROR";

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

  /** 410: the room exists but is rented. */
  static roomRented(message: string): AppError {
    return new AppError(410, "ROOM_RENTED", message);
  }

  static unprocessable(message: string): AppError {
    return new AppError(422, "UNPROCESSABLE_ENTITY", message);
  }

  /** 422: no sensible Metro trip between the two points. */
  static metroNotAvailable(message: string): AppError {
    return new AppError(422, "METRO_NOT_AVAILABLE", message);
  }

  /** 422: the search has no budget, no filter and nothing usable in its text. */
  static queryNotUnderstood(message: string): AppError {
    return new AppError(422, "QUERY_NOT_UNDERSTOOD", message);
  }
}

export interface ErrorBody {
  error: { code: ErrorCode; message: string };
}

export function toErrorBody(code: ErrorCode, message: string): ErrorBody {
  return { error: { code, message } };
}
