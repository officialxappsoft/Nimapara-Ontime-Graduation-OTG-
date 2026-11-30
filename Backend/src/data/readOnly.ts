import mongoose from "mongoose";
import { ApiError } from "../utils/ApiError.js";

export const STUDENT_MANAGEMENT_DB = "student_management";
export const STUDENT_PORTAL_DB = "student-management";
export const COLLEGE_RESULT_DB = "nimapara-repair";

function requireClient() {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) {
    throw new ApiError(503, "Database is not connected");
  }

  return mongoose.connection.getClient();
}

/** Lists collection names. This does not create a database or collection. */
export async function listCollectionNames(databaseName: string): Promise<Set<string>> {
  try {
    const listed = await requireClient()
      .db(databaseName)
      .listCollections({}, { nameOnly: true })
      .toArray();

    return new Set(listed.map((collection) => collection.name));
  } catch {
    return new Set();
  }
}

/**
 * Reads documents with a projection.
 * find() on a missing collection returns no documents and does not create it.
 */
export async function readDocuments(
  databaseName: string,
  collectionName: string,
  projection: Record<string, 1>,
  filter: Record<string, unknown> = {},
): Promise<Record<string, unknown>[]> {
  const documents = await requireClient()
    .db(databaseName)
    .collection(collectionName)
    .find(filter, { projection })
    .toArray();

  return documents.map((document) => ({ ...document }));
}
