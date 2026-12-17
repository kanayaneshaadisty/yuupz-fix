import type { ClientSession, Db, Document } from "mongodb";

/** Replace stable fixtures on each startup, matching the Go seeder's refresh behavior. */
export async function replaceSeedRecords(
  database: Db,
  collectionName: string,
  records: Document[],
  session: ClientSession,
): Promise<void> {
  if (records.length === 0) return;

  await database.collection<Document>(collectionName).bulkWrite(
    records.map((record) => ({
      replaceOne: {
        filter: { _id: record._id },
        replacement: record,
        upsert: true,
      },
    })),
    { ordered: true, session },
  );
}
