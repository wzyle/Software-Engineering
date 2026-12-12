import { Router } from "express";
import { requireAuth, type ResolveSession } from "../../common/require-auth.js";
import { parseOrThrow } from "../../common/validate.js";
import type { Repositories } from "../../infrastructure/repositories/index.js";
import { toRoomSummary } from "./room.mapper.js";
import { roomIdParamsSchema } from "./room.schemas.js";
import type { RoomService } from "./room.service.js";

export function createSavedRouter(
  resolveSession: ResolveSession,
  { accounts, rooms }: Repositories,
  service: RoomService,
  now: () => Date,
) {
  const router = Router();
  router.use(requireAuth(resolveSession, "ROOM_SEEKER"));
  router.get("/", async (_req, res) => {
    const saved = await accounts.saved(res.locals.auth.userId);
    const list = await rooms.findByIds(saved.map((entry) => entry.roomId));
    const byId = new Map(list.map((room) => [room.id, room]));
    const items = saved.flatMap(({ roomId, savedAt }) => {
      const room = byId.get(roomId);
      if (!room) return [];
      const { title, status, price, district, area, images } = toRoomSummary(room);
      return [
        { roomId, title, status, savedAt, price, district, area, thumbnail: images[0] ?? null },
      ];
    });
    res.set("Cache-Control", "no-store").json({ items });
  });
  router.put("/:roomId", async (req, res) => {
    const { roomId } = parseOrThrow(roomIdParamsSchema, req.params);
    const { room } = await service.getDetails(roomId, undefined);
    await accounts.save({ roomId: room.id, userId: res.locals.auth.userId, savedAt: now() });
    res.sendStatus(204);
  });
  router.delete("/:roomId", async (req, res) => {
    const { roomId } = parseOrThrow(roomIdParamsSchema, req.params);
    await accounts.unsave(res.locals.auth.userId, roomId);
    res.sendStatus(204);
  });
  return router;
}
