import {
  HM29_DB_NAME,
  HM29_ROOM_IDS,
  createHm29SeedData,
  type Hm29Profile,
} from "../../data/seed/hm29.seed.js";
import { DEMO_DB_NAMES } from "../../config/demo-target.js";
import { createExpandedDemoRooms } from "../../data/seed/expanded-demo.seed.js";
import { createSeedData, type SeedData } from "../../data/seed/index.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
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
async function writeSeed(models: Models, seed: SeedData): Promise<SeedSummary> {
  await models.rooms.bulkWrite(
    seed.rooms.map((room) => {
      const doc = roomToDoc(room);
      return { replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } };
    }),
  );
  if (seed.commuteCache.length > 0)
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

export class SeedTargetError extends Error {
  override readonly name = "SeedTargetError";
}

export const EXPANDED_DEMO_TARGETS = DEMO_DB_NAMES;

/**
 * Empties commuteCache in a demo database, so routed times are asked for again. Never allowed on
 * another database.
 */
export async function clearDemoCommuteCache(
  commuteCache: Models["commuteCache"],
  dryRun: boolean,
): Promise<number> {
  assertExpandedDemoTarget(commuteCache.db.name);
  if (dryRun) return commuteCache.countDocuments({});
  return (await commuteCache.deleteMany({})).deletedCount;
}

export function assertExpandedDemoTarget(dbName: string): void {
  if (!EXPANDED_DEMO_TARGETS.some((target) => target === dbName)) {
    throw new SeedTargetError(
      `Demo commands require --target=${EXPANDED_DEMO_TARGETS.join(" or --target=")}.`,
    );
  }
}

/** Adds the demo catalog without replacing a room that has already been seeded or edited. */
export async function seedExpandedDemo(
  rooms: Models["rooms"],
  dryRun: boolean,
): Promise<{ originalRooms: number; expandedRooms: number; roomsToInsert: number }> {
  assertExpandedDemoTarget(rooms.db.name);
  const original = createSeedRooms();
  const expanded = createExpandedDemoRooms();
  const docs = [...original, ...expanded].map(roomToDoc);
  const counts = { originalRooms: original.length, expandedRooms: expanded.length };

  if (dryRun) {
    const existing = await rooms.countDocuments({ _id: { $in: docs.map((doc) => doc._id) } });
    return { ...counts, roomsToInsert: docs.length - existing };
  }

  await rooms.createIndexes();
  const result = await rooms.bulkWrite(
    docs.map(({ _id, ...fields }) => ({
      updateOne: { filter: { _id }, update: { $setOnInsert: fields }, upsert: true },
    })),
  );
  return { ...counts, roomsToInsert: result.upsertedCount };
}

export function assertSeedTarget(dbName: string, profile?: Hm29Profile): void {
  if (profile !== undefined && dbName !== HM29_DB_NAME) {
    throw new SeedTargetError(`Fixture profiles require MONGODB_DB_NAME=${HM29_DB_NAME}.`);
  }
}

export async function assertFixtureRoomsOnly(models: Models): Promise<void> {
  assertSeedTarget(models.rooms.db.name, "baseline");
  const foreignRoom = await models.rooms.exists({ _id: { $nin: HM29_ROOM_IDS } });
  if (foreignRoom) {
    throw new SeedTargetError(
      `Seed stopped: ${HM29_DB_NAME} contains a room outside the HM-29 fixture IDs.`,
    );
  }
}

export async function seedDatabase(models: Models, profile?: Hm29Profile): Promise<SeedSummary> {
  const dbName = models.rooms.db.name;
  assertSeedTarget(dbName, profile);
  if (dbName !== HM29_DB_NAME) {
    return writeSeed(models, createSeedData());
  }

  await assertFixtureRoomsOnly(models);
  const seed = createHm29SeedData(profile ?? "baseline");
  const selectedIds = new Set(seed.rooms.map(({ id }) => id));
  const otherIds = HM29_ROOM_IDS.filter((id) => !selectedIds.has(id));
  await models.rooms.deleteMany({ _id: { $in: otherIds } });
  await models.commuteCache.deleteMany({ roomId: { $in: HM29_ROOM_IDS } });
  return writeSeed(models, seed);
}

/** Preserve auto-seeding for the prototype when starting with an empty room collection. */
export async function seedPrototypeIfEmpty(models: Models): Promise<boolean> {
  if (
    models.rooms.db.name === HM29_DB_NAME ||
    (await models.rooms.estimatedDocumentCount()) !== 0
  ) {
    return false;
  }
  await writeSeed(models, createSeedData());
  return true;
}
