import type { Request, Response } from "express";
import { getOtgOverview, getSemesterReport } from "../services/otgStats.service.js";
import { ApiError } from "../utils/ApiError.js";
import { admissionYearParamsSchema, cohortParamsSchema, semesterQuerySchema } from "../validators/otg.js";

function validationMessage(issues: Array<{ path: PropertyKey[]; message: string }>): string {
  return issues
    .map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`)
    .join(" ");
}

function routeParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function selectedSemester(query: Request["query"]): number | undefined {
  if (query.semester === undefined) return undefined;
  const semester = Array.isArray(query.semester) ? query.semester[0] : query.semester;
  const parsed = semesterQuerySchema.safeParse({ semester });
  if (!parsed.success) {
    throw new ApiError(400, validationMessage(parsed.error.issues));
  }
  return parsed.data.semester;
}

export async function getAdmissionBatches(_req: Request, res: Response): Promise<void> {
  const data = await getOtgOverview();
  res.status(200).json({
    success: true,
    message: "Admission-year OTG statistics",
    data,
  });
}

export async function getAdmissionYearSemesters(req: Request, res: Response): Promise<void> {
  const params = admissionYearParamsSchema.safeParse({
    admissionYear: routeParam(req.params.admissionYear),
  });
  if (!params.success) {
    throw new ApiError(400, validationMessage(params.error.issues));
  }

  const data = await getSemesterReport({
    admissionYear: params.data.admissionYear,
    semester: selectedSemester(req.query),
  });
  res.status(200).json({
    success: true,
    message: `Semester history for admission year ${params.data.admissionYear}`,
    data,
  });
}

export async function getCohortSemesters(req: Request, res: Response): Promise<void> {
  const params = cohortParamsSchema.safeParse({
    cohortKey: routeParam(req.params.cohortKey),
  });
  if (!params.success) {
    throw new ApiError(400, validationMessage(params.error.issues));
  }

  const data = await getSemesterReport({
    cohortKey: params.data.cohortKey,
    semester: selectedSemester(req.query),
  });
  res.status(200).json({
    success: true,
    message: `Semester history for ${params.data.cohortKey}`,
    data,
  });
}
