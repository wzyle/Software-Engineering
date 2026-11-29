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

const filtersSchema = z.object({
  districts: z.array(z.string().max(100)).max(30).nullish(),
  minArea: z.number().positive().max(10_000).nullish(),
  amenities: z.array(z.string().max(100)).max(30).nullish(),
  roomType: z.string().max(50).nullish(),
});

/** Rent bounds, both inclusive. `budget` wins over `max` when both are sent. */
const priceRangeSchema = z.object({
  min: z.number().int().positive().max(1_000_000_000).nullish(),
  max: z.number().int().positive().max(1_000_000_000).nullish(),
});

/** Every field is optional; the service requires at least one of query, budget and filters. */
export const createSearchSchema = z.object({
  query: z.string().max(500).nullish(),
  budget: z.number().positive().max(1_000_000_000).nullish(),
  priceRange: priceRangeSchema.nullish(),
  filters: filtersSchema.nullish(),
  importance: z
    .object({
      budget: importanceLevel.default("medium"),
      commute: importanceLevel.default("medium"),
      quiet: importanceLevel.default("medium"),
      traffic: importanceLevel.default("medium"),
    })
    .nullish(),
  destinations: destinationListSchema.nullish(),
  analyze: z.boolean().nullish(),
});

export const replaceDestinationsSchema = z.object({
  destinations: destinationListSchema,
});

export const searchIdParamsSchema = z.object({ searchId: z.string().min(1).max(100) });

export type CreateSearchInput = z.infer<typeof createSearchSchema>;
export type DestinationInput = z.infer<typeof destinationSchema>;
