import type { Request, RequestHandler } from "express";
import { AppError } from "./errors.js";

export interface AuthUser {
  userId: string;
  role: "ROOM_SEEKER" | "LISTING_PROVIDER";
}

export type UserRole = AuthUser["role"];
export type ResolveSession = (token: string) => Promise<AuthUser | null>;

export function bearerToken(request: Request) {
  return /^Bearer ([^\s,]+)$/i.exec(request.get("authorization") ?? "")?.[1];
}

export function requireAuth(resolveSession?: ResolveSession, role?: UserRole): RequestHandler {
  return async (request, response, next) => {
    const token = bearerToken(request);
    const user = token && resolveSession ? await resolveSession(token) : null;
    if (!user) throw new AppError(401, "UNAUTHENTICATED", "Sign in required");
    if (role && user.role !== role)
      throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    response.locals.auth = user;
    next();
  };
}
