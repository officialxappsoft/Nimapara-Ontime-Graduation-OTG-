export const PASS_RULE =
  "A declared result is a pass when its classification is present and is not Fail or Absent. Pass percentage divides passes by students with a declared result for that semester.";

export type CountGroup = {
  label: string;
  count: number;
};

export type ProgrammeStream = "Arts" | "Science" | "Commerce" | "BCA" | "BBA";

export type StudentGenderValue = "Male" | "Female";

export type StudentSheetProfile = {
  gender: StudentGenderValue;
  category: string | null;
};

export type DepartmentStudent = {
  name: string;
  gender: StudentGenderValue | null;
  category: string | null;
};

export type DepartmentStatistic = {
  department: string;
  studentsAdmittedInFirstSemester: number;
  percentageOfStudentsPassed: number | null;
  students: DepartmentStudent[];
};

export type StreamStatistic = {
  stream: ProgrammeStream;
  studentsAdmittedInFirstSemester: number;
  percentageOfStudentsPassed: number | null;
  departments: DepartmentStatistic[];
};

export type SemesterStatus = "declared" | "subject-selection-only" | "not-recorded";

export type SemesterStatistic = {
  semester: number;
  status: SemesterStatus;
  source: string | null;
  studentCount: number | null;
  passedCount: number | null;
  failedCount: number | null;
  absentCount: number | null;
  unclassifiedCount: number | null;
  passPercentage: number | null;
  isLastDeclared: boolean;
  note: string;
  streams: StreamStatistic[];
};

export type CohortStatistic = {
  key: string;
  admissionYear: string | null;
  programmeGroup: "UG";
  label: string;
  firstSemesterAdmissionCount: number | null;
  firstSemesterRecordCount: number | null;
  lastDeclaredSemester: number | null;
  declaredStudentCount: number | null;
  passedCount: number | null;
  failedCount: number | null;
  absentCount: number | null;
  passPercentage: number | null;
  groups: CountGroup[];
  streams: StreamStatistic[];
  sources: string[];
  limitations: string[];
  semesters: SemesterStatistic[];
};

export type OtgOverview = {
  readOnly: true;
  configuredDatabase: string;
  sources: string[];
  passRule: string;
  includedStreams: ProgrammeStream[];
  excludedProgrammes: ["PG", "BBA", "BCA"];
  batches: CohortStatistic[];
  missingInformation: string[];
};

type StudentRow = {
  id: string;
  roll: string | null;
  collegeRollNo: string | null;
  name: string | null;
  department: string | null;
  feeStream: string | null;
  feeYearLevel: string | null;
};

type MarksheetRow = {
  studentId: string;
  studentType: string;
  semester: number;
  classification: string | null;
};

type SheetRow = {
  roll: string | null;
  collegeRollNo: string | null;
  name: string | null;
  department: string | null;
  classification: string | null;
  batch: string | null;
  stream: string | null;
  header: boolean;
};

export type OtgSnapshot = {
  studentManagementCollections: Set<string>;
  studentPortalCollections: Set<string>;
  ugStudents: StudentRow[];
  marksheets: MarksheetRow[];
  secondSemester2024: SheetRow[];
  thirdSemester2024: SheetRow[];
  thirdSemester2024Source: string | null;
  firstSemesterAdmissions: SheetRow[];
  firstSemester2025Sheet: SheetRow[];
  firstSemester2025Source: string | null;
  gendersBySheetRoll: Map<string, StudentSheetProfile>;
};

function normalizeLabel(value: string | null): string {
  return (value ?? "").toLowerCase().replace(/[^a-z]/g, "");
}

const PROGRAMME_ORDER = ["Arts", "Science", "Commerce", "BCA", "BBA"] as const;

function displayStream(value: string | null): ProgrammeStream | null {
  const key = normalizeLabel(value);
  if (key === "arts") return "Arts";
  if (key === "science") return "Science";
  if (key === "commerce") return "Commerce";
  return null;
}

function programmeStream(department: string | null, stream: string | null): ProgrammeStream | null {
  const departmentKey = normalizeLabel(department);
  const streamKey = normalizeLabel(stream);
  if (departmentKey === "bca" || streamKey === "bca") return "BCA";
  if (departmentKey === "bba" || streamKey === "bba") return "BBA";
  return displayStream(stream);
}

function admissionCounts(values: Array<ProgrammeStream | null>): Map<ProgrammeStream, number> {
  const counts = new Map<ProgrammeStream, number>();
  for (const stream of PROGRAMME_ORDER) counts.set(stream, 0);
  for (const stream of values) {
    if (!stream) continue;
    counts.set(stream, (counts.get(stream) ?? 0) + 1);
  }
  return counts;
}

function streamStatistics(
  admitted: Map<StreamStatistic["stream"], number>,
  results: Map<StreamStatistic["stream"], Array<string | null>> | null,
): StreamStatistic[] {
  return PROGRAMME_ORDER.flatMap((stream) => {
    const admittedCount = admitted.get(stream) ?? 0;
    const classifications = results?.get(stream) ?? [];
    if (admittedCount === 0 && classifications.length === 0) return [];

    const tally =
      results === null
        ? null
        : tallyUnique(
            classifications.map((classification, index) => ({
              id: `${stream}-${index}`,
              classification,
            })),
          );

    return [
      {
        stream,
        studentsAdmittedInFirstSemester: admittedCount,
        percentageOfStudentsPassed:
          tally === null || tally.total === 0 ? null : percentage(tally.passed, tally.total),
        departments: [],
      },
    ];
  });
}

type DepartmentPerson = {
  stream: ProgrammeStream | null;
  department: string | null;
  name?: string | null;
  gender?: StudentGenderValue | null;
  category?: string | null;
  classification?: string | null;
};

function departmentMaps(
  rows: DepartmentPerson[],
): Map<ProgrammeStream, Map<string, DepartmentPerson[]>> {
  const grouped = new Map<ProgrammeStream, Map<string, DepartmentPerson[]>>();
  for (const row of rows) {
    const department = row.department?.trim();
    if (!row.stream || !department) continue;
    let byDepartment = grouped.get(row.stream);
    if (!byDepartment) {
      byDepartment = new Map();
      grouped.set(row.stream, byDepartment);
    }
    const existing = byDepartment.get(department);
    if (existing) existing.push(row);
    else byDepartment.set(department, [row]);
  }
  return grouped;
}

function withDepartments(
  streams: StreamStatistic[],
  admittedRows: DepartmentPerson[],
  resultRows: DepartmentPerson[] | null,
): StreamStatistic[] {
  const admittedByStream = departmentMaps(admittedRows);
  const resultsByStream = resultRows ? departmentMaps(resultRows) : null;

  return streams.map((stream) => {
    const admitted = admittedByStream.get(stream.stream) ?? new Map<string, DepartmentPerson[]>();
    const classes = resultsByStream?.get(stream.stream) ?? new Map<string, DepartmentPerson[]>();

    const departments = [...new Set([...admitted.keys(), ...classes.keys()])].sort().map((department) => {
      const classifications = classes.get(department) ?? [];
      const tally =
        resultRows === null
          ? null
          : tallyUnique(
              classifications.map((row, index) => ({
                id: `${department}-${index}`,
                classification: row.classification ?? null,
              })),
            );
      const admittedStudents = admitted.get(department) ?? [];
      return {
        department,
        studentsAdmittedInFirstSemester: admittedStudents.length,
        percentageOfStudentsPassed:
          tally === null || tally.total === 0 ? null : percentage(tally.passed, tally.total),
        students: admittedStudents
          .flatMap((row) =>
            row.name ? [{ name: row.name, gender: row.gender ?? null, category: row.category ?? null }] : [],
          )
          .sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: "base" })),
      };
    });

    return { ...stream, departments };
  });
}

type Tally = {
  total: number;
  passed: number;
  failed: number;
  absent: number;
  unclassified: number;
  conflicts: number;
};

function percentage(passed: number, total: number): number | null {
  if (total === 0) return null;
  return Math.round((passed / total) * 10000) / 100;
}

function countGroups(values: Array<string | null>, blankLabel: string): CountGroup[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    const label = value?.trim() || blankLabel;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));
}

function formatGroups(groups: CountGroup[]): string {
  return groups.map((group) => `${group.label}: ${group.count}`).join(", ");
}

function tallyUnique(
  rows: Array<{ id: string; classification: string | null }>,
): Tally {
  const byStudent = new Map<string, Set<string>>();
  for (const row of rows) {
    const existing = byStudent.get(row.id) ?? new Set<string>();
    existing.add(row.classification?.trim().toLowerCase() ?? "");
    byStudent.set(row.id, existing);
  }

  const tally: Tally = {
    total: byStudent.size,
    passed: 0,
    failed: 0,
    absent: 0,
    unclassified: 0,
    conflicts: 0,
  };

  for (const values of byStudent.values()) {
    if (values.size !== 1) {
      tally.conflicts += 1;
      tally.unclassified += 1;
      continue;
    }

    const [value] = values;
    if (!value) tally.unclassified += 1;
    else if (value === "fail") tally.failed += 1;
    else if (value === "absent") tally.absent += 1;
    else tally.passed += 1;
  }

  return tally;
}

function declaredSemester(
  semester: number,
  source: string,
  tally: Tally,
  note: string,
  streams: StreamStatistic[],
): SemesterStatistic {
  const conflictNote =
    tally.conflicts > 0
      ? ` ${tally.conflicts} students have conflicting classifications and are not counted as passes.`
      : "";

  return {
    semester,
    status: "declared",
    source,
    studentCount: tally.total,
    passedCount: tally.passed,
    failedCount: tally.failed,
    absentCount: tally.absent,
    unclassifiedCount: tally.unclassified,
    passPercentage: percentage(tally.passed, tally.total),
    isLastDeclared: false,
    note: `${note}${conflictNote}`,
    streams,
  };
}

function subjectSemester(
  semester: number,
  source: string,
  studentCount: number,
  note: string,
  streams: StreamStatistic[],
): SemesterStatistic {
  return {
    semester,
    status: "subject-selection-only",
    source,
    studentCount,
    passedCount: null,
    failedCount: null,
    absentCount: null,
    unclassifiedCount: null,
    passPercentage: null,
    isLastDeclared: false,
    note,
    streams,
  };
}

function missingSemester(
  semester: number,
  source: string | null,
  studentCount: number | null,
  note: string,
  streams: StreamStatistic[],
): SemesterStatistic {
  return {
    semester,
    status: "not-recorded",
    source,
    studentCount,
    passedCount: null,
    failedCount: null,
    absentCount: null,
    unclassifiedCount: null,
    passPercentage: null,
    isLastDeclared: false,
    note,
    streams,
  };
}

function markLastDeclared(semesters: SemesterStatistic[]): number | null {
  const declared = semesters.filter((semester) => semester.status === "declared");
  if (declared.length === 0) return null;

  const last = Math.max(...declared.map((semester) => semester.semester));
  for (const semester of semesters) {
    semester.isLastDeclared = semester.semester === last && semester.status === "declared";
  }
  return last;
}

function resultFields(semester: SemesterStatistic | undefined): Pick<
  CohortStatistic,
  "declaredStudentCount" | "passedCount" | "failedCount" | "absentCount" | "passPercentage"
> {
  if (semester?.status !== "declared") {
    return {
      declaredStudentCount: null,
      passedCount: null,
      failedCount: null,
      absentCount: null,
      passPercentage: null,
    };
  }

  return {
    declaredStudentCount: semester.studentCount,
    passedCount: semester.passedCount,
    failedCount: semester.failedCount,
    absentCount: semester.absentCount,
    passPercentage: semester.passPercentage,
  };
}

const CATEGORY_LABELS: Record<string, string> = {
  gen: "General",
  obc: "OBC",
  sc: "SC",
  st: "ST",
  others: "Others",
};

function categoryLabel(value: string | null): string | null {
  if (!value) return null;
  return CATEGORY_LABELS[value.toLowerCase()] ?? value;
}

function profileForCollegeRoll(
  collegeRollNo: string | null,
  genders: Map<string, StudentSheetProfile>,
): StudentSheetProfile | null {
  if (!collegeRollNo) return null;
  const serialText = collegeRollNo.slice(collegeRollNo.lastIndexOf("-") + 1);
  const serial = Number(serialText);
  const needsScienceMarker = collegeRollNo.startsWith("BS") && !collegeRollNo.startsWith("BS(");
  const sheetRoll =
    needsScienceMarker && Number.isInteger(serial)
      ? `${serial >= 500 ? "BS(B)" : "BS(P)"}${collegeRollNo.slice(2)}`
      : collegeRollNo;
  const profile = genders.get(sheetRoll);
  if (!profile) return null;
  return { gender: profile.gender, category: categoryLabel(profile.category) };
}

function rollsOf(students: StudentRow[]): Set<string> {
  const rolls = new Set<string>();
  for (const student of students) {
    if (student.roll) rolls.add(student.roll);
  }
  return rolls;
}

function matchedRolls(rows: SheetRow[], rolls: Set<string>): SheetRow[] {
  return rows.filter((row) => !row.header && row.roll !== null && rolls.has(row.roll));
}

export function buildOtgOverview(snapshot: OtgSnapshot, configuredDatabase: string): OtgOverview {
  const missingInformation = [
    "BCA and BBA are excluded. PG students are not included.",
    "student_management and student-management are read directly. The API does not copy them into another database.",
  ];
  const batches = [build2025Batch(snapshot), build2024Batch(snapshot, missingInformation)].filter(
    (batch): batch is CohortStatistic => batch !== null,
  );

  if (snapshot.studentManagementCollections.size === 0) {
    missingInformation.push("The student_management database has no collections.");
  }
  if (snapshot.studentPortalCollections.size === 0) {
    missingInformation.push("The student-management database has no collections.");
  }

  return {
    readOnly: true,
    configuredDatabase,
    sources: ["student_management", "student-management"],
    passRule: PASS_RULE,
    includedStreams: ["Arts", "Science", "Commerce"],
    excludedProgrammes: ["PG", "BBA", "BCA"],
    batches,
    missingInformation,
  };
}

function sheetSemester(
  semester: number,
  source: string,
  rows: SheetRow[],
  streamByRoll: Map<string, ProgrammeStream>,
  admittedByStream: Map<ProgrammeStream, number>,
  cohortSize: number,
): SemesterStatistic {
  const usable = rows.filter((row) => !row.header && row.roll !== null);
  const grouped = new Map<ProgrammeStream, Array<string | null>>();
  let declared = false;
  for (const row of usable) {
    if (row.classification !== null) declared = true;
    const stream = row.roll ? streamByRoll.get(row.roll) : undefined;
    if (!stream) continue;
    const existing = grouped.get(stream) ?? [];
    existing.push(row.classification);
    grouped.set(stream, existing);
  }
  const streams = streamStatistics(admittedByStream, declared ? grouped : null);
  if (!declared) {
    return subjectSemester(
      semester,
      source,
      usable.length,
      `${source} has no classification, so the pass percentage cannot be calculated.`,
      streams,
    );
  }

  const tally = tallyUnique(
    usable.map((row) => ({ id: row.roll as string, classification: row.classification })),
  );
  const matchedRollsCount = new Set(usable.map((row) => row.roll)).size;
  return declaredSemester(
    semester,
    source,
    tally,
    `${source} holds this semester. ${cohortSize - matchedRollsCount} students in this batch have no row here.`,
    streams,
  );
}

function build2025Batch(snapshot: OtgSnapshot): CohortStatistic | null {
  if (snapshot.firstSemester2025Source) {
    const source = snapshot.firstSemester2025Source;
    const admissions: SheetRow[] = [];
    const programmes: Array<ProgrammeStream | null> = [];
    const streamByRoll = new Map<string, ProgrammeStream>();
    const people: DepartmentPerson[] = [];
    for (const row of snapshot.firstSemester2025Sheet) {
      if (row.header) continue;
      const stream = programmeStream(row.department, row.stream);
      if (stream === "BCA" || stream === "BBA") continue;
      admissions.push(row);
      programmes.push(stream);
      if (stream && row.roll) streamByRoll.set(row.roll, stream);
      const profile = profileForCollegeRoll(row.collegeRollNo, snapshot.gendersBySheetRoll);
      people.push({
        stream,
        department: row.department,
        name: row.name,
        classification: row.classification,
        gender: profile?.gender ?? null,
        category: profile?.category ?? null,
      });
    }
    const admittedByStream = admissionCounts(programmes);
    const semester = sheetSemester(1, source, admissions, streamByRoll, admittedByStream, admissions.length);
    const declared = semester.status === "declared";
    const streamRows = withDepartments(semester.streams, people, declared ? people : null);
    semester.streams = streamRows;

    return {
      key: "admission-2025",
      admissionYear: "2025",
      programmeGroup: "UG",
      label: "Admission year 2025",
      firstSemesterAdmissionCount: admissions.length,
      firstSemesterRecordCount: admissions.length,
      lastDeclaredSemester: declared ? 1 : null,
      ...resultFields(declared ? semester : undefined),
      groups: countGroups(
        admissions.map((row) => row.stream ?? row.department),
        "(blank stream)",
      ),
      streams: streamRows,
      sources: [source],
      limitations: [
        "The 2025 first semester is read from the 1st-sem-2025 collection.",
      ],
      semesters: [semester],
    };
  }

  const source = "student-management.ugfirstsem2025";
  if (!snapshot.studentPortalCollections.has("ugfirstsem2025")) return null;

  const admissions: SheetRow[] = [];
  const programmes: Array<ProgrammeStream | null> = [];
  for (const row of snapshot.firstSemesterAdmissions) {
    if (row.header || row.batch !== "2025") continue;
    const stream = programmeStream(row.department, row.stream);
    if (stream === "BCA" || stream === "BBA") continue;
    admissions.push(row);
    programmes.push(stream);
  }
  const streams = streamStatistics(admissionCounts(programmes), null);
  const semesters: SemesterStatistic[] = [
    subjectSemester(
      1,
      source,
      admissions.length,
      "",
      streams,
    ),
  ];

  return {
    key: "admission-2025",
    admissionYear: "2025",
    programmeGroup: "UG",
    label: "Admission year 2025",
    firstSemesterAdmissionCount: admissions.length,
    firstSemesterRecordCount: admissions.length,
    lastDeclaredSemester: 1,
    ...resultFields(undefined),
    groups: countGroups(
      admissions.map((row) => row.stream),
      "(blank stream)",
    ),
    streams,
    sources: [source],
    limitations: [
      "The 2025 first semester is stored in student-management.ugfirstsem2025. The paper columns contain subject titles, not marks or a classification, so the pass percentage is left blank.",
    ],
    semesters,
  };
}

function build2024Batch(snapshot: OtgSnapshot, missingInformation: string[]): CohortStatistic | null {
  if (!snapshot.studentManagementCollections.has("ugstudents")) {
    missingInformation.push("student_management.ugstudents is not present, so the 2024 batch cannot be read.");
    return null;
  }

  const students: StudentRow[] = [];
  const programmes: Array<ProgrammeStream | null> = [];
  const streamByStudentId = new Map<string, ProgrammeStream>();
  const streamByRoll = new Map<string, ProgrammeStream>();
  for (const student of snapshot.ugStudents) {
    const stream = programmeStream(student.department, student.feeStream);
    if (stream === "BCA" || stream === "BBA") continue;
    students.push(student);
    programmes.push(stream);
    if (!stream) continue;
    streamByStudentId.set(student.id, stream);
    if (student.roll) streamByRoll.set(student.roll, stream);
  }
  const cohortSize = students.length;
  const rolls = rollsOf(students);
  const ugIds = new Set(students.map((student) => student.id));
  const limitations = [
    "ugstudents has no admission-year field. These students are reported as the 2024 batch because their roll numbers match student-management.2ndsem2024 and do not appear in the 2025 admission list.",
    `BCA and BBA students are excluded. ${students.length} Arts, Science, and Commerce students remain in the 2024 batch.`,
    `Observed feeYearLevel values on ugstudents: ${formatGroups(countGroups(students.map((student) => student.feeYearLevel), "(blank)")) || "none"}.`,
  ];

  const linked = snapshot.marksheets.filter(
    (row) => row.studentType === "UGStudent" && ugIds.has(row.studentId),
  );
  const admittedByStream = admissionCounts(programmes);
  const departmentByRoll = new Map<string, string | null>();
  const departmentByStudentId = new Map<string, string | null>();
  for (const student of students) {
    departmentByStudentId.set(student.id, student.department);
    if (student.roll) departmentByRoll.set(student.roll, student.department);
  }

  function departmentResults(semester: number): DepartmentPerson[] {
    if (semester === 1) {
      return linked
        .filter((row) => row.semester === 1)
        .map((row) => ({
          stream: streamByStudentId.get(row.studentId) ?? null,
          department: departmentByStudentId.get(row.studentId) ?? null,
          classification: row.classification,
        }));
    }

    const sheet = semester === 3 ? snapshot.thirdSemester2024 : snapshot.secondSemester2024;
    return matchedRolls(sheet, rolls).map((row) => ({
      stream: row.roll ? streamByRoll.get(row.roll) ?? programmeStream(row.department, row.stream) : null,
      department: (row.roll ? departmentByRoll.get(row.roll) : null) ?? row.department,
      classification: row.classification,
    }));
  }

  function groupResults(
    results: Array<{ id: string; classification: string | null }>,
    streamById: Map<string, StreamStatistic["stream"]>,
  ): Map<StreamStatistic["stream"], Array<string | null>> {
    const grouped = new Map<StreamStatistic["stream"], Array<string | null>>();
    for (const result of results) {
      const stream = streamById.get(result.id);
      if (!stream) continue;
      const existing = grouped.get(stream) ?? [];
      existing.push(result.classification);
      grouped.set(stream, existing);
    }
    return grouped;
  }
  const semesters: SemesterStatistic[] = [];
  const bySemester = new Map<number, MarksheetRow[]>();
  for (const row of linked) {
    const existing = bySemester.get(row.semester) ?? [];
    existing.push(row);
    bySemester.set(row.semester, existing);
  }

  for (const [semester, rows] of [...bySemester.entries()].sort((left, right) => left[0] - right[0])) {
    if (semester === 2) continue;
    const results = rows.map((row) => ({ id: row.studentId, classification: row.classification }));
    const tally = tallyUnique(results);
    semesters.push(
      declaredSemester(
        semester,
        "student_management.ugmarksheets",
        tally,
        `${tally.total} of ${cohortSize} UG students have a semester ${semester} marksheet.`,
        streamStatistics(admittedByStream, groupResults(results, streamByStudentId)),
      ),
    );
  }

  if (snapshot.studentPortalCollections.has("2ndsem2024")) {
    const matched = matchedRolls(snapshot.secondSemester2024, rolls);
    const matchedRollSet = new Set(matched.flatMap((row) => (row.roll ? [row.roll] : [])));
    const missing = [...rolls].filter((roll) => !matchedRollSet.has(roll)).length;
    const results = matched
      .filter((row) => row.roll !== null)
      .map((row) => ({ id: row.roll as string, classification: row.classification }));
    const tally = tallyUnique(results);
    semesters.push(
      declaredSemester(
        2,
        "student-management.2ndsem2024",
        tally,
        `Semester 2 results are stored in this collection. ${missing} UG students have no row here.`,
        streamStatistics(admittedByStream, groupResults(results, streamByRoll)),
      ),
    );
  } else {
    limitations.push("student-management.2ndsem2024 is not present.");
  }

  if (snapshot.thirdSemester2024Source) {
    const matched = matchedRolls(snapshot.thirdSemester2024, rolls);
    semesters.push(
      matched.length === 0
        ? missingSemester(
            3,
            snapshot.thirdSemester2024Source,
            0,
            "3rd-sem-2024 was found, but none of its roll numbers match the 2024 UG batch.",
            streamStatistics(admittedByStream, null),
          )
        : sheetSemester(
            3,
            snapshot.thirdSemester2024Source,
            matched,
            streamByRoll,
            admittedByStream,
            cohortSize,
          ),
    );
  } else {
    semesters.push(
      missingSemester(
        3,
        null,
        null,
        "The 3rd-sem-2024 collection was not found in student_management or student-management, so the semester 3 pass percentage cannot be calculated.",
        streamStatistics(admittedByStream, null),
      ),
    );
  }

  const ordered = semesters.sort((left, right) => left.semester - right.semester);
  const admittedPeople = students.map((student) => {
    const profile = profileForCollegeRoll(student.collegeRollNo, snapshot.gendersBySheetRoll);
    return {
      stream: streamByStudentId.get(student.id) ?? null,
      department: student.department,
      name: student.name,
      gender: profile?.gender ?? null,
      category: profile?.category ?? null,
    };
  });
  for (const semester of ordered) {
    if (semester.status !== "declared") continue;
    semester.streams = withDepartments(semester.streams, admittedPeople, departmentResults(semester.semester));
  }
  const lastDeclaredSemester = markLastDeclared(ordered);
  const last = ordered.find((semester) => semester.isLastDeclared);
  const firstSemesterStudents = new Set(
    linked.filter((row) => row.semester === 1).map((row) => row.studentId),
  );

  return {
    key: "admission-2024",
    admissionYear: "2024",
    programmeGroup: "UG",
    label: "Admission year 2024, UG",
    firstSemesterAdmissionCount: cohortSize,
    firstSemesterRecordCount: firstSemesterStudents.size,
    lastDeclaredSemester,
    ...resultFields(last),
    groups: countGroups(
      students.map((student) => student.feeStream),
      "(blank stream)",
    ),
    streams: last?.streams ?? streamStatistics(admittedByStream, null),
    sources: [
      "student_management.ugstudents",
      "student_management.ugmarksheets",
      "student-management.2ndsem2024",
      snapshot.thirdSemester2024Source ?? "3rd-sem-2024",
    ],
    limitations,
    semesters: ordered,
  };
}


export function findCohort(
  overview: OtgOverview,
  selector: { admissionYear?: string; cohortKey?: string },
): CohortStatistic | null {
  if (selector.admissionYear) {
    return overview.batches.find((batch) => batch.admissionYear === selector.admissionYear) ?? null;
  }

  return overview.batches.find((batch) => batch.key === selector.cohortKey) ?? null;
}
