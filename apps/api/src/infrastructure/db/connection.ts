import mongoose, { type Connection, type ConnectOptions } from "mongoose";
import { createModels, type Models } from "./schemas.js";

export interface MongoHandle {
  connection: Connection;
  models: Models;
  close: () => Promise<void>;
}

const SERVER_SELECTION_TIMEOUT_MS = 8000;
const LOCAL_HOSTS = /^mongodb:\/\/(?:[^@/]*@)?(?:localhost|127\.0\.0\.1|\[::1\])(?=[:/,?]|$)/i;

/** TLS is required for every server that is not on this machine. */
export function connectionOptions(uri: string, dbName: string): ConnectOptions {
  return {
    dbName,
    autoCreate: false,
    autoIndex: false,
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
    ...(LOCAL_HOSTS.test(uri) ? {} : { tls: true }),
  };
}

/** A readable reason for a failed connection. Connection strings and credentials are removed. */
export function describeMongoError(error: unknown): string {
  const name = error instanceof Error ? error.name : "Error";
  const raw = error instanceof Error ? error.message : String(error);
  const detail = raw
    .replace(/mongodb(\+srv)?:\/\/\S+/gi, "<connection string>")
    .replace(/\S+:\S+@\S+/g, "<credentials>")
    .slice(0, 300);
  let hint = "";
  if (/bad auth|authentication failed/i.test(raw)) {
    hint = "Check the user name and password (percent-encode special characters).";
  } else if (/not authorized|not allowed to do action/i.test(raw)) {
    hint = "The account has no permission on this database.";
  } else if (/ServerSelection/i.test(name)) {
    hint = "No server answered. Check the network and the Atlas IP access list (Network Access).";
  } else if (/ENOTFOUND|querySrv/i.test(raw)) {
    hint = "The cluster host name was not found. Check the connection string and DNS.";
  } else if (/MongoParse|InvalidArgument/i.test(name)) {
    hint = "The connection string is not valid.";
  }
  return `${name}: ${detail}${hint ? ` ${hint}` : ""}`;
}

/** Connect without creating collections, indexes or sample data. */
export async function connectMongo(uri: string, dbName: string): Promise<MongoHandle> {
  let connection: Connection | undefined;
  try {
    connection = mongoose.createConnection(uri, connectionOptions(uri, dbName));
    await connection.asPromise();
    const open = connection;
    return { connection: open, models: createModels(open), close: () => open.close() };
  } catch (error) {
    await connection?.close().catch(() => undefined);
    throw new Error(`MongoDB connection failed for ${dbName}. ${describeMongoError(error)}`);
  }
}

export async function initializeMongo(models: Models): Promise<void> {
  await Promise.all(
    [
      models.users,
      models.sessions,
      models.rooms,
      models.searches,
      models.commuteCache,
      models.savedRooms,
      models.listingReports,
      models.reportLocks,
      models.uploads,
    ].map(async (model) => {
      await model.createCollection();
      await model.createIndexes();
    }),
  );
}
