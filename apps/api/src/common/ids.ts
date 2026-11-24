import { randomBytes } from "node:crypto";

/** 24 hex characters, the same shape as a MongoDB ObjectId. */
export function newId(): string {
  return randomBytes(12).toString("hex");
}
