import mongoose from "mongoose";
import { ApiError } from "../utils/ApiError.js";
import { env } from "./env.js";

mongoose.set("strictQuery", true);
mongoose.set("autoIndex", false);
mongoose.set("autoCreate", false);

/**
 * Opens a connection without creating collections or indexes.
 * Existing databases, collections, and records are left unchanged.
 */
let connecting: Promise<void> | null = null;

mongoose.connection.on("error", () => {
  connecting = null;
});

export function connectDatabase(): Promise<void> {
  if (!env.mongoUri) {
    return Promise.reject(new ApiError(503, "MONGO_URI is not configured on the server."));
  }

  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) {
    return Promise.resolve();
  }

  if (!connecting) {
    connecting = mongoose
      .connect(env.mongoUri, {
        autoIndex: false,
        autoCreate: false,
        bufferCommands: false,
        serverSelectionTimeoutMS: 8000,
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        connecting = null;
        const text = error instanceof Error ? error.message : "Database connection failed";
        console.error(text.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "mongodb://[redacted]"));
        throw new ApiError(503, "The database could not be reached.");
      });
  }

  return connecting;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
}

/** Read-only ping against the admin database. Does not write application data. */
export async function pingDatabase(): Promise<boolean> {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) {
    return false;
  }

  try {
    await mongoose.connection.getClient().db("admin").command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}
