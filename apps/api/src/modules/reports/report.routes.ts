import { Router, type RequestHandler } from "express";
import type { ReportController } from "./report.controller.js";

export function createReportRouter(
  controller: ReportController,
  seekerOnly: RequestHandler,
): Router {
  const router = Router();
  router.post("/rooms/:roomId/reports", seekerOnly, controller.create);
  return router;
}
