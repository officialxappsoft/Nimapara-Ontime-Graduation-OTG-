import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { createApp } from "./app.js";

process.on("unhandledRejection", (error: unknown) => {
  const message = error instanceof Error ? error.message : "Unhandled rejection";
  console.error(message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "mongodb://[redacted]"));
});

const app = createApp();

export default app;

if (!process.env.VERCEL) {
  startLocalServer().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown startup error";
    console.error(env.mongoUri ? message.replaceAll(env.mongoUri, "[redacted]") : message);
    process.exit(1);
  });
}

async function startLocalServer(): Promise<void> {
  await connectDatabase();
  console.log("MongoDB connected");

  const server = app.listen(env.port, () => {
    console.log(`OTG API listening on http://localhost:${env.port}`);
  });

  server.on("error", (error: NodeJS.ErrnoException) => {
    console.error(error.message);
    void disconnectDatabase().finally(() => {
      process.exit(1);
    });
  });

  const shutdown = (signal: NodeJS.Signals): void => {
    console.log(`${signal} received. Closing server.`);
    server.close(() => {
      void disconnectDatabase()
        .then(() => {
          process.exit(0);
        })
        .catch((error: unknown) => {
          console.error("Failed to disconnect from MongoDB", error);
          process.exit(1);
        });
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}
