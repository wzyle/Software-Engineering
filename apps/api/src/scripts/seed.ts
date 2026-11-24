import { createLogger } from "../common/logger.js";
import { ConfigError, loadConfig } from "../config/env.js";
import { connectMongo } from "../infrastructure/db/connection.js";
import { seedDatabase } from "../infrastructure/db/seed.js";

/** `npm run seed --workspace @homie/api`: restores the sample data in MongoDB. Safe to run again. */
async function main(): Promise<void> {
  const config = loadConfig();
  if (!config.mongoUri) throw new ConfigError("MONGODB_URI is required to seed MongoDB");
  const logger = createLogger(config.logLevel);

  const mongo = await connectMongo(config.mongoUri, config.mongoDbName, logger);
  try {
    const summary = await seedDatabase(mongo.models);
    console.log(
      `Seeded database "${config.mongoDbName}": ${summary.rooms} rooms, ${summary.commuteCache} cached route.`,
    );
  } finally {
    await mongo.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
