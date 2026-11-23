import { Router } from "express";
import type { SearchController } from "./search.controller.js";

export function createSearchRouter(controller: SearchController): Router {
  const router = Router();
  router.post("/searches", controller.create);
  router.get("/searches/:searchId", controller.get);
  router.put("/searches/:searchId/destinations", controller.replaceDestinations);
  return router;
}
