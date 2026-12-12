import type { RequestHandler } from "express";
import { AppError } from "./errors.js";

export interface AuthUser {
  userId: string;
  role: "ROOM_SEEKER" | "LISTING_PROVIDER";
}

export type UserRole = AuthUser["role"];
export type ResolveSession = (token: string) => Promise<AuthUser | null>;

export function requireAuth(resolveSession?: ResolveSession, role?: UserRole): RequestHandler {
  return async (request, response, next) => {
    const match = /^Bearer ([^\s,]+)$/i.exec(request.get("authorization") ?? "");
    const user = match?.[1] && resolveSession ? await resolveSession(match[1]) : null;
    if (!user) throw new AppError(401, "UNAUTHENTICATED", "Sign in required");
    if (role && user.role !== role)
      throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    response.locals.auth = user;
    next();
  };
}
