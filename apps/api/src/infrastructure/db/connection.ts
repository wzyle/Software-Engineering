import mongoose, { type Connection } from "mongoose";
import { createModels, type Models } from "./schemas.js";

export interface MongoHandle {
  connection: Connection;
  models: Models;
  close: () => Promise<void>;
}

const SERVER_SELECTION_TIMEOUT_MS = 5000;

/** Connect without creating collections, indexes or sample data. */
export async function connectMongo(uri: string, dbName: string): Promise<MongoHandle> {
  const connection = mongoose.createConnection(uri, {
    dbName,
    autoCreate: false,
    autoIndex: false,
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
  });
  try {
    await connection.asPromise();
    return { connection, models: createModels(connection), close: () => connection.close() };
  } catch (error) {
    await connection.close();
    const name = error instanceof Error ? error.name : "Error";
    throw new Error(`MongoDB connection failed for ${dbName} (${name}).`);
  }
}

export async function initializeMongo(models: Models): Promise<void> {
  await Promise.all(
    [models.rooms, models.searches, models.commuteCache].map(async (model) => {
      await model.createCollection();
      await model.createIndexes();
    }),
  );
}
