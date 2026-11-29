import { ConfigError, loadConfig } from "../config/env.js";
import { HM29_DB_NAME, HM29_PROFILES, type Hm29Profile } from "../data/seed/hm29.seed.js";
import { connectMongo, initializeMongo } from "../infrastructure/db/connection.js";
import {
  assertExpandedDemoTarget,
  assertFixtureRoomsOnly,
  assertSeedTarget,
  SeedTargetError,
  seedDatabase,
  seedExpandedDemo,
} from "../infrastructure/db/seed.js";

function parseProfile(args: string[]): Hm29Profile | undefined {
  if (args.length === 0) return undefined;
  const profile = HM29_PROFILES.find((name) => args[0] === `--profile=${name}`);
  if (args.length !== 1 || !profile) {
    throw new ConfigError(`Use one --profile option: ${HM29_PROFILES.join(", ")}.`);
  }
  return profile;
}

async function runExpandedDemo(args: string[]): Promise<void> {
  const targetOption = args.find((arg) => arg.startsWith("--target="));
  const dryRun = args.includes("--dry-run");
  const dbName = targetOption?.slice("--target=".length) ?? "";
  assertExpandedDemoTarget(dbName);
  if (
    args.length !== (dryRun ? 3 : 2) ||
    args.some((arg) => !["--demo-expanded", targetOption, "--dry-run"].includes(arg))
  ) {
    throw new ConfigError("Use --demo-expanded --target=<database> [--dry-run].");
  }
  const uri =
    dbName === "homie"
      ? process.env.HOMIE_DEMO_MONGODB_URI?.trim()
      : process.env.HOMIE_DEMO_PREVIEW_MONGODB_URI?.trim() || process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new ConfigError(
      dbName === "homie"
        ? "Set HOMIE_DEMO_MONGODB_URI for the shared demo."
        : "Set HOMIE_DEMO_PREVIEW_MONGODB_URI or MONGODB_URI for the preview database.",
    );
  }
  const mongo = await connectMongo(uri, dbName);
  try {
    const result = await seedExpandedDemo(mongo.models.rooms, dryRun);
    const action = dryRun ? "would insert" : "inserted";
    console.log(
      `Demo "${dbName}": ${action} ${result.roomsToInsert} rooms (${result.originalRooms} original and ${result.expandedRooms} expanded IDs checked).`,
    );
  } finally {
    await mongo.close();
  }
}

/** `npm run seed --workspace @homie/api`: restores the sample data in MongoDB. Safe to run again. */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes("--demo-expanded")) {
    await runExpandedDemo(args);
    return;
  }
  const config = loadConfig();
  if (!config.mongoUri) throw new ConfigError("MONGODB_URI is required to seed MongoDB");
  const profile = parseProfile(args);
  assertSeedTarget(config.mongoDbName, profile);

  const mongo = await connectMongo(config.mongoUri, config.mongoDbName);
  try {
    if (config.mongoDbName === HM29_DB_NAME) await assertFixtureRoomsOnly(mongo.models);
    await initializeMongo(mongo.models);
    const summary = await seedDatabase(mongo.models, profile);
    console.log(
      `Seeded database "${config.mongoDbName}": ${summary.rooms} rooms, ${summary.commuteCache} cached routes.`,
    );
  } finally {
    await mongo.close();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof ConfigError || error instanceof SeedTargetError
      ? error.message
      : `MongoDB seed failed (${error instanceof Error ? error.name : "Error"}).`,
  );
  process.exit(1);
});
