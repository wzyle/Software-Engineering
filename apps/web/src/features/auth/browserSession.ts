import type { Session } from "../../../../api/src/modules/auth/auth.service";

const KEY = "homie.account.session";

export function readSession(): Session | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<Session> | null;
    if (
      session &&
      typeof session.accessToken === "string" &&
      session.accessToken.length > 0 &&
      typeof session.expiresAt === "string" &&
      Date.parse(session.expiresAt) > Date.now() &&
      typeof session.user?.id === "string" &&
      typeof session.user.fullName === "string" &&
      typeof session.user.email === "string" &&
      ["ROOM_SEEKER", "LISTING_PROVIDER"].includes(session.user.role)
    )
      return { accessToken: session.accessToken, expiresAt: session.expiresAt, user: session.user };
  } catch {
    // The browser can block storage or have an unreadable value.
  }
  writeSession(null);
  return null;
}

export function writeSession(session: Session | null) {
  try {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Sign-in still works in memory when storage is unavailable.
  }
}
