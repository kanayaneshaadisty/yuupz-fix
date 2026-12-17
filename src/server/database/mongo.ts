import "server-only";

import { MongoClient, type Db } from "mongodb";

import { getMongoEnv } from "@/server/config/env";

type MongoGlobal = typeof globalThis & {
  __yuupzMongoClient?: MongoClient;
};

const mongoGlobal = globalThis as MongoGlobal;

/** Creates the client lazily. Creating it does not open a database connection. */
export function getMongoClient(): MongoClient {
  if (mongoGlobal.__yuupzMongoClient) {
    return mongoGlobal.__yuupzMongoClient;
  }

  const { MONGODB_URI } = getMongoEnv();
  const client = new MongoClient(MONGODB_URI, {
    appName: "yuupz-lms",
    serverSelectionTimeoutMS: 5_000,
  });

  mongoGlobal.__yuupzMongoClient = client;
  return client;
}

/** Returns a Db handle for adapters that connect on their first database call. */
export function getMongoDatabaseForAdapter(): Db {
  const { MONGODB_DB } = getMongoEnv();
  return getMongoClient().db(MONGODB_DB);
}

export async function getMongoDatabase(): Promise<Db> {
  const { MONGODB_DB } = getMongoEnv();
  const client = getMongoClient();

  await client.connect();
  return client.db(MONGODB_DB);
}
