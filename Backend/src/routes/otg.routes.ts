import { Router } from "express";
import {
  getAdmissionBatches,
  getAdmissionYearSemesters,
  getCohortSemesters,
} from "../controllers/otg.controller.js";

export const otgRouter = Router();

otgRouter.get("/batches", getAdmissionBatches);
otgRouter.get("/batches/:admissionYear/semesters", getAdmissionYearSemesters);
otgRouter.get("/cohorts/:cohortKey/semesters", getCohortSemesters);
