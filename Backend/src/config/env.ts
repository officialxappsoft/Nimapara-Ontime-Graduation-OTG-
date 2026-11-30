import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("production"),
  PORT: z.preprocess(
    (value) => (value === "" || value === undefined ? undefined : value),
    z.coerce.number().int().positive().default(5000),
  ),
  MONGO_URI: z.string().trim().default(""),
  CORS_ORIGIN: z.preprocess(
    (value) => (value === "" || value === undefined ? undefined : value),
    z.string().trim().min(1).default("http://localhost:5173"),
  ),
});

const parsed = envSchema.safeParse({
  NODE_ENV: ["development", "production", "test"].includes(process.env.NODE_ENV ?? "")
    ? process.env.NODE_ENV
    : "production",
  PORT: process.env.PORT,
  MONGO_URI: process.env.MONGO_URI ?? "",
  CORS_ORIGIN: process.env.CORS_ORIGIN,
});

if (!parsed.success) {
  console.error("Environment values were ignored because they are invalid. Defaults will be used.");
}

const fallback = {
  NODE_ENV: "production" as const,
  PORT: 5000,
  MONGO_URI: process.env.MONGO_URI?.trim() ?? "",
  CORS_ORIGIN: "http://localhost:5173",
};

const config = parsed.success ? parsed.data : fallback;

export const env = {
  nodeEnv: config.NODE_ENV,
  port: config.PORT,
  mongoUri: config.MONGO_URI,
  corsOrigin: config.CORS_ORIGIN,
} as const;
