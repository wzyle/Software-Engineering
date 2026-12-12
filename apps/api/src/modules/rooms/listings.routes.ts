import { Router } from "express";
import { requireAuth, type ResolveSession } from "../../common/require-auth.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";

export function createListingsRouter(resolveSession: ResolveSession, rooms: RoomRepository) {
  const router = Router();
  router.get("/", requireAuth(resolveSession, "LISTING_PROVIDER"), async (_req, res) => {
    const owned = await rooms.findAll({ providerId: res.locals.auth.userId });
    const items = owned
      .filter((room) => room.status !== "REMOVED")
      .map(({ id, title, address, price, status }) => ({ id, title, address, price, status }));
    res.set("Cache-Control", "no-store").json({ items });
  });
  return router;
}
