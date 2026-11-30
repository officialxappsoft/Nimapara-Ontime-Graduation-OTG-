import type { ErrorRequestHandler } from "express";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

function isInvalidJsonError(error: unknown): boolean {
  return (
    error instanceof SyntaxError &&
    "type" in error &&
    (error as { type?: unknown }).type === "entity.parse.failed"
  );
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (isInvalidJsonError(error)) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON body",
    });
    return;
  }

  const statusCode = error instanceof ApiError ? error.statusCode : 500;
  const message =
    error instanceof ApiError && error.isOperational
      ? error.message
      : "Internal server error";

  res.status(statusCode).json({
    success: false,
    message,
    ...(env.nodeEnv === "development" && error instanceof Error
      ? { stack: error.stack }
      : {}),
  });
};
