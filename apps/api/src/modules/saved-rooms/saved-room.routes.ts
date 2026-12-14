import { Router, type RequestHandler } from "express";
import type { SavedRoomController } from "./saved-room.controller.js";

/** `seekerOnly` guards each route, not the router, so other paths are not affected. */
export function createSavedRoomRouter(
  controller: SavedRoomController,
  seekerOnly: RequestHandler,
): Router {
  const router = Router();
  router.get("/me/saved-rooms", seekerOnly, controller.list);
  router.put("/me/saved-rooms/:roomId", seekerOnly, controller.save);
  router.delete("/me/saved-rooms/:roomId", seekerOnly, controller.remove);
  return router;
}
