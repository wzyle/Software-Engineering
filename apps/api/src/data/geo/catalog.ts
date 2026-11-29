import { readFileSync } from "node:fs";
import { z } from "zod";

/**
 * The shared location catalogue (packages/geo-data/catalog.json). It is read at start-up from the
 * repository, so the relative path is the same from src/ and from the compiled dist/ folder.
 */
const CATALOG_URL = new URL("../../../../../packages/geo-data/catalog.json", import.meta.url);

const entrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  address: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  aliases: z.array(z.string()).default([]),
});

const catalogSchema = z.object({
  places: z.array(entrySchema).min(1),
  metroLine1: z.array(entrySchema).min(2),
});

export type CatalogEntry = z.infer<typeof entrySchema>;

const catalog = catalogSchema.parse(JSON.parse(readFileSync(CATALOG_URL, "utf8")));

export const CATALOG_PLACES: readonly CatalogEntry[] = catalog.places;
/** Stations in line order, from Bến Thành to Bến xe Suối Tiên. */
export const CATALOG_METRO_STATIONS: readonly CatalogEntry[] = catalog.metroLine1;
