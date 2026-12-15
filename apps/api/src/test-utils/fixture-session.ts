import type { AuthUser, ResolveSession } from "../common/require-auth.js";

/** Test-only resolver for requireAuth: each key is a bearer token, its value the signed-in user. */
export function createFixtureResolver(users: Record<string, AuthUser>): ResolveSession {
  const sessions = new Map(Object.entries(users));
  return async (token) => sessions.get(token) ?? null;
}
