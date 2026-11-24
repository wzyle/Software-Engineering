import { Router } from "express";
import type { PlaceController } from "./place.controller.js";

export function createPlaceRouter(controller: PlaceController): Router {
  const router = Router();
  router.get("/places/suggest", controller.suggest);
  return router;
}
