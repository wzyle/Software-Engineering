import { createSeedData } from "../../data/seed/index.js";
import { cacheToDoc, roomToDoc } from "../repositories/mongo/mappers.js";
import type { Models } from "./schemas.js";

export interface SeedSummary {
  rooms: number;
  commuteCache: number;
}

/**
 * Writes the seed data with upserts by fixed _id (rooms) and by (roomId, destinationKey) (cache).
 * Running it again overwrites the same records, so it restores them to the seeded values and never
 * creates duplicates. Records that are not part of the seed are left alone.
 */
export async function seedDatabase(models: Models): Promise<SeedSummary> {
  const seed = createSeedData();
  await models.rooms.bulkWrite(
    seed.rooms.map((room) => {
      const doc = roomToDoc(room);
      return { replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } };
    }),
  );
  await models.commuteCache.bulkWrite(
    seed.commuteCache.map((entry) => {
      const doc = cacheToDoc(entry);
      return {
        replaceOne: {
          filter: { roomId: doc.roomId, destinationKey: doc.destinationKey },
          replacement: doc,
          upsert: true,
        },
      };
    }),
  );
  return { rooms: seed.rooms.length, commuteCache: seed.commuteCache.length };
}
