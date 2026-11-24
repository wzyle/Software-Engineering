import { z } from "zod";

const importanceLevel = z.enum(["low", "medium", "high"]);

export const destinationSchema = z.object({
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().max(300).default(""),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  priority: z.number().int().min(1).max(3).default(1),
});

/** The limit of 3 destinations is checked by the service (422), not here (400). */
export const destinationListSchema = z.array(destinationSchema).max(50);

export const createSearchSchema = z.object({
  query: z.string().trim().min(1).max(500),
  budget: z.number().positive().max(1_000_000_000),
  importance: z.object({
    budget: importanceLevel,
    commute: importanceLevel,
    quiet: importanceLevel,
    traffic: importanceLevel,
  }),
  destinations: destinationListSchema.default([]),
});

export const replaceDestinationsSchema = z.object({
  destinations: destinationListSchema,
});

export const searchIdParamsSchema = z.object({ searchId: z.string().min(1).max(100) });

export type CreateSearchInput = z.infer<typeof createSearchSchema>;
export type DestinationInput = z.infer<typeof destinationSchema>;
