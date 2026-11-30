import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);
mongoose.set("autoIndex", false);
mongoose.set("autoCreate", false);

/**
 * Opens a connection without creating collections or indexes.
 * Existing databases, collections, and records are left unchanged.
 */
export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.mongoUri, {
    autoIndex: false,
    autoCreate: false,
    bufferCommands: false,
  });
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
