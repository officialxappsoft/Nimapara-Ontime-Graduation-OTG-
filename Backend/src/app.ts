import cors from "cors";
import express from "express";
import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { apiRouter } from "./routes/index.js";

export function createApp(): express.Express {
  const app = express();
  const origins = [
    ...new Set(
      [...env.corsOrigin.split(","), "http://localhost:5173", "http://127.0.0.1:5173"]
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    ),
  ];

  app.disable("x-powered-by");
  app.use(
    cors({
      origin: origins,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(async (_req, _res, next) => {
    try {
      await connectDatabase();
      next();
    } catch (error) {
      next(error);
    }
  });
  app.use("/api", apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
