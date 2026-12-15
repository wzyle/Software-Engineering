import { Router } from "express";
import { requireAuth, type ResolveSession } from "../../common/require-auth.js";
import type { RoomController } from "./room.controller.js";

export function createRoomRouter(
  controller: RoomController,
  resolveSession?: ResolveSession,
): Router {
  const router = Router();
  router.get(
    "/me/listings",
    requireAuth(resolveSession, "LISTING_PROVIDER"),
    controller.myListings,
  );
  router.delete(
    "/listings/:roomId",
    requireAuth(resolveSession, "LISTING_PROVIDER"),
    controller.removeListing,
  );
  router.post("/rooms/compare", controller.compare);
  router.get("/rooms/:roomId", controller.details);
  router.get("/rooms/:roomId/route", controller.route);
  router.get("/rooms/:roomId/nearby", controller.nearby);
  return router;
}
