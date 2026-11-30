import { Router } from "express";
import { healthRouter } from "./health.routes.js";
import { otgRouter } from "./otg.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/otg", otgRouter);
