import { z } from "zod";

export const roomIdParamsSchema = z.object({ roomId: z.string().min(1).max(100) });

export const roomDetailsQuerySchema = z.object({
  searchId: z.string().min(1).max(100).optional(),
});

/** A query value that must be written once and be a number. */
const coordinate = (limit: number) =>
  z.string().trim().min(1).transform(Number).pipe(z.number().min(-limit).max(limit));

export const roomRouteQuerySchema = z.object({
  lat: coordinate(90),
  lng: coordinate(180),
  mode: z.enum(["motorbike", "walking", "metro"]),
});

/** The 2 to 4 rooms rule is checked by the service (422), not here (400). */
export const compareBodySchema = z.object({
  roomIds: z.array(z.string().min(1).max(100)).max(50),
  searchId: z.string().min(1).max(100),
});

export type CompareInput = z.infer<typeof compareBodySchema>;
