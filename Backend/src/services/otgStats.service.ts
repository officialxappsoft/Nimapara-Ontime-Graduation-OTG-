import { env } from "../config/env.js";
import {
  COLLEGE_RESULT_DB,
  listCollectionNames,
  readDocuments,
  STUDENT_MANAGEMENT_DB,
  STUDENT_PORTAL_DB,
} from "../data/readOnly.js";
import {
  buildOtgOverview,
  findCohort,
  type CohortStatistic,
  type OtgSnapshot,
  type SemesterStatistic,
  type StreamStatistic,
} from "../domain/otgStats.js";
import { readStudentGenders } from "../models/studentGender.model.js";
import { ApiError } from "../utils/ApiError.js";

type StudentRow = OtgSnapshot["ugStudents"][number];
type SheetRow = OtgSnapshot["firstSemesterAdmissions"][number];

function readString(document: Record<string, unknown>, key: string): string | null {
  const value = document[key];
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 ? text : null;
}

function readId(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "object" && value !== null && "toString" in value) {
    const text = String(value).trim();
    return text.length > 0 ? text : null;
  }
  return null;
}

function readSemester(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) return null;
  return value;
}

function usableRoll(value: string | null): string | null {
  if (value === null) return null;
  if (/^(autonomous\s+roll\s+no|roll\s+no|name of the students)$/i.test(value)) return null;
  return value;
}

function personName(value: string | null): string | null {
  if (value === null) return null;
  if (/^(name|name of the students|student name)$/i.test(value)) return null;
  return value;
}

function isHeader(department: string | null, roll: string | null): boolean {
  if (roll === null) return true;
  return department?.toLowerCase() === "department";
}

function toStudent(document: Record<string, unknown>, rollKey: string): StudentRow {
  return {
    id: readId(document._id) ?? "",
    roll: usableRoll(readString(document, rollKey)),
    collegeRollNo: readString(document, "collegeRollNo"),
    name: personName(readString(document, "name") ?? readString(document, "Name")),
    department: readString(document, "Department"),
    feeStream: readString(document, "feeStream"),
    feeYearLevel: readString(document, "feeYearLevel"),
  };
}

function toSheet(
  document: Record<string, unknown>,
  classificationKey: string | null,
): SheetRow {
  const department = readString(document, "Department");
  const roll = usableRoll(readString(document, "Autonomous Roll No"));
  return {
    roll,
    collegeRollNo: readString(document, "collegeRollNo"),
    name: personName(
      readString(document, "name") ??
        readString(document, "Name") ??
        readString(document, "Name of the Students"),
    ),
    department,
    classification: classificationKey
      ? readString(document, classificationKey) ?? readString(document, "classification")
      : null,
    batch: readString(document, "batch"),
    stream: readString(document, "Stream"),
    header: isHeader(department, roll),
  };
}

function databaseNameFromUri(uri: string): string {
  try {
    const name = decodeURIComponent(new URL(uri).pathname.replace(/^\//, ""));
    return name || "(none)";
  } catch {
    return "(configured)";
  }
}

function fromRepairResult(document: Record<string, unknown>): Record<string, unknown> {
  return {
    ...document,
    _id: document.autonomousRollNo,
    "Autonomous Roll No": document.autonomousRollNo,
    Department: document.department,
    Stream: document.stream,
    Classification: document.classification,
    feeStream: document.stream,
  };
}

async function loadRepairSnapshot(repairCollections: Set<string>): Promise<OtgSnapshot> {
  const projection = {
    autonomousRollNo: 1,
    collegeRollNo: 1,
    name: 1,
    department: 1,
    stream: 1,
    classification: 1,
    batch: 1,
    semester: 1,
  } as Record<string, 1>;

  async function readRepair(collectionName: string): Promise<Record<string, unknown>[]> {
    if (!repairCollections.has(collectionName)) return [];
    return readDocuments(COLLEGE_RESULT_DB, collectionName, projection);
  }

  const [batch2024, firstSemester2024, secondSemester2024, thirdSemester2024, firstSemester2025] =
    await Promise.all([
      readRepair("2024batch-UG"),
      readRepair("firstsem-2024"),
      readRepair("2nd-sem-2024"),
      readRepair("3rd-sem-2024"),
      readRepair("1st-sem-2025"),
    ]);

  return {
    studentManagementCollections: new Set(["ugstudents", "ugmarksheets"]),
    studentPortalCollections: new Set(secondSemester2024.length > 0 ? ["2ndsem2024"] : []),
    ugStudents: batch2024.map((document) => toStudent(fromRepairResult(document), "Autonomous Roll No")),
    marksheets: firstSemester2024.flatMap((document) => {
      const studentId = readId(document.autonomousRollNo);
      if (!studentId) return [];
      return [
        {
          studentId,
          studentType: "UGStudent",
          semester: readSemester(document.semester) ?? 1,
          classification: readString(document, "classification"),
        },
      ];
    }),
    secondSemester2024: secondSemester2024.map((document) => toSheet(fromRepairResult(document), "Classification")),
    thirdSemester2024: thirdSemester2024.map((document) => toSheet(fromRepairResult(document), "Classification")),
    thirdSemester2024Source: thirdSemester2024.length > 0 ? `${COLLEGE_RESULT_DB}.3rd-sem-2024` : null,
    firstSemesterAdmissions: [],
    firstSemester2025Sheet: firstSemester2025.map((document) => toSheet(fromRepairResult(document), "Classification")),
    firstSemester2025Source: firstSemester2025.length > 0 ? `${COLLEGE_RESULT_DB}.1st-sem-2025` : null,
    gendersBySheetRoll: new Map(),
  };
}

async function loadSnapshot(): Promise<OtgSnapshot> {
  const gendersBySheetRoll = await readStudentGenders();
  const snapshot = await readSnapshot();
  snapshot.gendersBySheetRoll = gendersBySheetRoll;
  return snapshot;
}

async function readSnapshot(): Promise<OtgSnapshot> {
  const [studentManagementCollections, studentPortalCollections, repairCollections] = await Promise.all([
    listCollectionNames(STUDENT_MANAGEMENT_DB),
    listCollectionNames(STUDENT_PORTAL_DB),
    listCollectionNames(COLLEGE_RESULT_DB),
  ]);

  if (!studentManagementCollections.has("ugstudents")) {
    const repair = new Set([
      ...repairCollections,
      "2024batch-UG",
      "firstsem-2024",
      "2nd-sem-2024",
      "3rd-sem-2024",
      "1st-sem-2025",
    ]);
    return loadRepairSnapshot(repair);
  }

  async function readIfPresent(
    databaseName: string,
    collectionName: string,
    present: boolean,
    projection: Record<string, 1>,
    filter: Record<string, unknown> = {},
  ): Promise<Record<string, unknown>[]> {
    if (!present) return [];
    return readDocuments(databaseName, collectionName, projection, filter);
  }

  const sheetProjection = {
    "Autonomous Roll No": 1,
    name: 1,
    Name: 1,
    "Name of the Students": 1,
    Department: 1,
    Classification: 1,
    classification: 1,
    Stream: 1,
    batch: 1,
  } as Record<string, 1>;

  async function readNamedSheet(collectionName: string): Promise<{
    source: string | null;
    documents: Record<string, unknown>[];
  }> {
    const expected = collectionName.toLowerCase();
    const locations = [
      [STUDENT_MANAGEMENT_DB, studentManagementCollections],
      [STUDENT_PORTAL_DB, studentPortalCollections],
    ] as const;
    for (const [databaseName, names] of locations) {
      const actual = [...names].find((name) => name.toLowerCase() === expected);
      if (!actual) continue;
      return {
        source: `${databaseName}.${actual}`,
        documents: await readDocuments(databaseName, actual, sheetProjection),
      };
    }
    return { source: null, documents: [] };
  }

  const [
    ugDocuments,
    marksheetDocuments,
    secondSemester2024,
    firstSemesterAdmissions,
    thirdSemester2024,
    firstSemester2025,
  ] = await Promise.all([
    readIfPresent(STUDENT_MANAGEMENT_DB, "ugstudents", studentManagementCollections.has("ugstudents"), {
      _id: 1,
      "Autonomous Roll No": 1,
      collegeRollNo: 1,
      name: 1,
      Name: 1,
      Department: 1,
      feeStream: 1,
      feeYearLevel: 1,
    }),
    readIfPresent(
      STUDENT_MANAGEMENT_DB,
      "ugmarksheets",
      studentManagementCollections.has("ugmarksheets"),
      {
        student: 1,
        studentType: 1,
        semester: 1,
        classification: 1,
      },
      { studentType: "UGStudent" },
    ),
    readIfPresent(STUDENT_PORTAL_DB, "2ndsem2024", studentPortalCollections.has("2ndsem2024"), {
      "Autonomous Roll No": 1,
      Classification: 1,
      Department: 1,
    }),
    readIfPresent(STUDENT_PORTAL_DB, "ugfirstsem2025", studentPortalCollections.has("ugfirstsem2025"), {
      "Autonomous Roll No": 1,
      Department: 1,
      Stream: 1,
      batch: 1,
    }),
    readNamedSheet("3rd-sem-2024"),
    readNamedSheet("1st-sem-2025"),
  ]);

  return {
    studentManagementCollections,
    studentPortalCollections,
    ugStudents: ugDocuments.map((document) => toStudent(document, "Autonomous Roll No")),
    marksheets: marksheetDocuments.flatMap((document) => {
      const studentId = readId(document.student);
      const studentType = readString(document, "studentType");
      const semester = readSemester(document.semester);
      if (!studentId || !studentType || semester === null) return [];
      return [
        {
          studentId,
          studentType,
          semester,
          classification: readString(document, "classification"),
        },
      ];
    }),
    secondSemester2024: secondSemester2024.map((document) => toSheet(document, "Classification")),
    thirdSemester2024: thirdSemester2024.documents.map((document) => toSheet(document, "Classification")),
    thirdSemester2024Source: thirdSemester2024.source,
    firstSemesterAdmissions: firstSemesterAdmissions.map((document) => toSheet(document, null)),
    firstSemester2025Sheet: firstSemester2025.documents.map((document) => toSheet(document, "Classification")),
    firstSemester2025Source: firstSemester2025.source,
    gendersBySheetRoll: new Map(),
  };
}

const DISTRICT = "Puri";
const COLLEGE_NAME = "Nimapara Autonomous College";

export type OtgListRow = {
  district: typeof DISTRICT;
  collegeName: typeof COLLEGE_NAME;
  yearOfAdmission: string | null;
  studentsAdmittedInFirstSemester: number | null;
  lastSemesterResultDeclared: number | null;
  percentageOfStudentsPassed: number | null;
  streams: StreamStatistic[];
  limitations: string[];
};

export type PreviousSemesterRow = {
  yearOfAdmission: string | null;
  studentsAdmittedInFirstSemester: number | null;
  semester: number;
  percentageOfStudentsPassed: number | null;
  status: SemesterStatistic["status"];
  note: string;
  streams: StreamStatistic[];
};

function toListRow(cohort: CohortStatistic): OtgListRow {
  return {
    district: DISTRICT,
    collegeName: COLLEGE_NAME,
    yearOfAdmission: cohort.admissionYear,
    studentsAdmittedInFirstSemester: cohort.firstSemesterAdmissionCount,
    lastSemesterResultDeclared: cohort.lastDeclaredSemester,
    percentageOfStudentsPassed: cohort.passPercentage,
    streams: cohort.streams,
    limitations: cohort.limitations,
  };
}

const OVERVIEW_CACHE_MS = 60_000;

let cachedOverview: { at: number; value: ReturnType<typeof buildOtgOverview> } | null = null;
let overviewRequest: Promise<ReturnType<typeof buildOtgOverview>> | null = null;

function loadBuiltOverview(): Promise<ReturnType<typeof buildOtgOverview>> {
  if (cachedOverview && Date.now() - cachedOverview.at < OVERVIEW_CACHE_MS) {
    return Promise.resolve(cachedOverview.value);
  }

  if (!overviewRequest) {
    overviewRequest = loadSnapshot()
      .then((snapshot) => {
        const value = buildOtgOverview(snapshot, databaseNameFromUri(env.mongoUri));
        cachedOverview = { at: Date.now(), value };
        return value;
      })
      .finally(() => {
        overviewRequest = null;
      });
  }

  return overviewRequest;
}

function toPreviousRow(cohort: CohortStatistic, semester: SemesterStatistic): PreviousSemesterRow {
  return {
    yearOfAdmission: cohort.admissionYear,
    studentsAdmittedInFirstSemester: cohort.firstSemesterAdmissionCount,
    semester: semester.semester,
    percentageOfStudentsPassed: semester.passPercentage,
    status: semester.status,
    note: semester.note,
    streams: semester.streams,
  };
}

export async function getOtgOverview(): Promise<{
  readOnly: true;
  district: typeof DISTRICT;
  collegeName: typeof COLLEGE_NAME;
  includedStreams: Array<"Arts" | "Science" | "Commerce" | "BCA" | "BBA">;
  excludedProgrammes: ["PG", "BBA", "BCA"];
  passRule: string;
  rows: OtgListRow[];
  missingInformation: string[];
}> {
  const overview = await loadBuiltOverview();
  return {
    readOnly: true,
    district: DISTRICT,
    collegeName: COLLEGE_NAME,
    includedStreams: overview.includedStreams,
    excludedProgrammes: overview.excludedProgrammes,
    passRule: overview.passRule,
    rows: overview.batches.map(toListRow),
    missingInformation: [
      ...overview.missingInformation,
      "Male, female, SC, and ST pass percentages are not stored on these student records, so that category report cannot be calculated.",
      "Admission years 2015 through 2023 are not present in the connected student collections.",
    ],
  };
}

export async function getSemesterReport(selector: {
  admissionYear?: string;
  cohortKey?: string;
  semester?: number;
}): Promise<{
  district: typeof DISTRICT;
  collegeName: typeof COLLEGE_NAME;
  yearOfAdmission: string | null;
  studentsAdmittedInFirstSemester: number | null;
  lastSemesterResultDeclared: number | null;
  percentageOfStudentsPassed: number | null;
  previousSemesters: PreviousSemesterRow[];
  limitations: string[];
}> {
  const overview = await loadBuiltOverview();
  const cohort = findCohort(overview, selector);
  if (!cohort) {
    const years = overview.batches.map((batch) => batch.admissionYear).filter((year) => year !== null);
    const target = selector.admissionYear
      ? `Admission year ${selector.admissionYear} is not in the Arts, Science, and Commerce OTG scope`
      : `Cohort ${selector.cohortKey ?? ""} was not found`;
    throw new ApiError(
      404,
      `${target}. Available admission years: ${years.join(", ") || "none"}. PG is excluded.`,
    );
  }

  const selected =
    selector.semester === undefined
      ? cohort.semesters
      : cohort.semesters.filter((semester) => semester.semester === selector.semester);
  if (selector.semester !== undefined && selected.length === 0) {
    const available = cohort.semesters.map((semester) => semester.semester).join(", ");
    throw new ApiError(
      404,
      `Semester ${selector.semester} is outside this batch. Available semesters: ${available || "none"}.`,
    );
  }

  return {
    district: DISTRICT,
    collegeName: COLLEGE_NAME,
    yearOfAdmission: cohort.admissionYear,
    studentsAdmittedInFirstSemester: cohort.firstSemesterAdmissionCount,
    lastSemesterResultDeclared: cohort.lastDeclaredSemester,
    percentageOfStudentsPassed: cohort.passPercentage,
    previousSemesters: selected.map((semester) => toPreviousRow(cohort, semester)),
    limitations: cohort.limitations,
  };
}
