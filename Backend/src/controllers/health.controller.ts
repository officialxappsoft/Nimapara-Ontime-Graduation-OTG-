import type { Request, Response } from "express";
import { pingDatabase } from "../config/db.js";

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const databaseConnected = await pingDatabase();
  const healthy = databaseConnected;

  res.status(healthy ? 200 : 503).json({
    success: healthy,
    message: healthy
      ? "OTG API is healthy"
      : "OTG API is running but the database is unavailable",
    data: {
      status: healthy ? "ok" : "degraded",
      database: databaseConnected ? "connected" : "disconnected",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  });
}
