import { Router } from "express";
import type { RoomController } from "./room.controller.js";

export function createRoomRouter(controller: RoomController): Router {
  const router = Router();
  router.post("/rooms/compare", controller.compare);
  router.get("/rooms/:roomId", controller.details);
  router.get("/rooms/:roomId/route", controller.route);
  router.get("/rooms/:roomId/nearby", controller.nearby);
  return router;
}
