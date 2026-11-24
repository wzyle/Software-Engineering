import { pino, type Logger } from "pino";
import type { AppConfig } from "../config/env.js";

export type { Logger };

/** JSON logger. Authorization headers and cookies are never written to the log. */
export function createLogger(level: AppConfig["logLevel"]): Logger {
  return pino({
    level,
    redact: ["req.headers.authorization", "req.headers.cookie"],
  });
}
