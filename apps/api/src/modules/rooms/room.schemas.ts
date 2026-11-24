import { z } from "zod";

export const roomIdParamsSchema = z.object({ roomId: z.string().min(1).max(100) });

export const roomDetailsQuerySchema = z.object({
  searchId: z.string().min(1).max(100).optional(),
});

/** The 2 to 4 rooms rule is checked by the service (422), not here (400). */
export const compareBodySchema = z.object({
  roomIds: z.array(z.string().min(1).max(100)).max(50),
  searchId: z.string().min(1).max(100),
});

export type CompareInput = z.infer<typeof compareBodySchema>;
