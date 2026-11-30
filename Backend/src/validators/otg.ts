import { z } from "zod";

export const admissionYearParamsSchema = z.object({
  admissionYear: z.string().regex(/^\d{4}$/, "Admission year must be a 4-digit year"),
});

export const cohortParamsSchema = z.object({
  cohortKey: z
    .string()
    .regex(/^[a-z0-9-]+$/, "Cohort key is not valid")
    .max(80),
});

export const semesterQuerySchema = z.object({
  semester: z.coerce.number().int().min(1).max(12).optional(),
});
