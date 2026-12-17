import type { Request, Response } from "express";
import { z } from "zod";
import type { AuthUser } from "../../common/require-auth.js";
import { parseOrThrow } from "../../common/validate.js";
import { roomIdParamsSchema } from "../rooms/room.schemas.js";
import type { ReportService } from "./report.service.js";

const reportBodySchema = z.object({ reason: z.string().trim().min(1).max(500) });

export class ReportController {
  constructor(private readonly service: ReportService) {}

  create = async (request: Request, response: Response): Promise<void> => {
    const { roomId } = parseOrThrow(roomIdParamsSchema, request.params);
    const { reason } = parseOrThrow(reportBodySchema, request.body);
    const { userId } = response.locals.auth as AuthUser;
    response.status(201).json({ reportId: await this.service.report(userId, roomId, reason) });
  };
}
