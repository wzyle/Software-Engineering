import mongoose, { type Connection } from "mongoose";
import type { Logger } from "../../common/logger.js";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import { roomToDoc } from "../repositories/mongo/mappers.js";
import { createModels, type Models } from "./schemas.js";

export interface MongoHandle {
  connection: Connection;
  models: Models;
  close: () => Promise<void>;
}

const SERVER_SELECTION_TIMEOUT_MS = 5000;

/** Connects, builds the contract indexes and seeds the sample rooms when the collection is empty. */
export async function connectMongo(
  uri: string,
  dbName: string,
  logger: Logger,
): Promise<MongoHandle> {
  const connection = await mongoose
    .createConnection(uri, { dbName, serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS })
    .asPromise();
  const models = createModels(connection);
  await Promise.all([models.rooms.init(), models.searches.init(), models.commuteCache.init()]);

  if ((await models.rooms.estimatedDocumentCount()) === 0) {
    await models.rooms.insertMany(createSeedRooms().map(roomToDoc));
    logger.info("seeded the rooms collection with the sample rooms");
  }
  return { connection, models, close: () => connection.close() };
}
