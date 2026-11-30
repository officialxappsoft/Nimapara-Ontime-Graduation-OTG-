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
      [
        ...env.corsOrigin.split(","),
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://nimapara-ontime-graduation-otg-1y9d.vercel.app",
      ]
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    ),
  ];

  function isAllowedOrigin(requestOrigin: string): boolean {
    if (
      origins.includes(requestOrigin) ||
      requestOrigin.startsWith("http://localhost:") ||
      requestOrigin.startsWith("http://127.0.0.1:")
    ) {
      return true;
    }

    try {
      const url = new URL(requestOrigin);
      return (
        url.protocol === "https:" &&
        url.hostname.endsWith(".vercel.app") &&
        url.hostname.startsWith("nimapara-ontime-graduation")
      );
    } catch {
      return false;
    }
  }

  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const requestOrigin = req.header("origin");
    if (requestOrigin && isAllowedOrigin(requestOrigin)) {
      res.setHeader("Access-Control-Allow-Origin", requestOrigin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }

    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }

    next();
  });
  app.use(
    cors({
      origin(requestOrigin, callback) {
        if (!requestOrigin || isAllowedOrigin(requestOrigin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.get("/", (_req, res) => {
    res.json({ success: true, message: "OTG API is running" });
  });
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
