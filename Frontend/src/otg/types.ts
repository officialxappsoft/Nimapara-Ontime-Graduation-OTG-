export type DepartmentStudent = {
  name: string;
  gender: "Male" | "Female" | null;
  category: string | null;
};

export type DepartmentRow = {
  department: string;
  studentsAdmittedInFirstSemester: number;
  percentageOfStudentsPassed: number | null;
  students: DepartmentStudent[];
};

export type StreamRow = {
  stream: "Arts" | "Science" | "Commerce" | "BCA" | "BBA";
  studentsAdmittedInFirstSemester: number;
  percentageOfStudentsPassed: number | null;
  departments: DepartmentRow[];
};

export type OtgListRow = {
  district: string;
  collegeName: string;
  yearOfAdmission: string | null;
  studentsAdmittedInFirstSemester: number | null;
  lastSemesterResultDeclared: number | null;
  percentageOfStudentsPassed: number | null;
  streams: StreamRow[];
  limitations: string[];
};

export type OtgOverview = {
  readOnly: true;
  district: string;
  collegeName: string;
  includedStreams: string[];
  excludedProgrammes: string[];
  passRule: string;
  rows: OtgListRow[];
  missingInformation: string[];
};

export type PreviousSemesterRow = {
  yearOfAdmission: string | null;
  studentsAdmittedInFirstSemester: number | null;
  semester: number;
  percentageOfStudentsPassed: number | null;
  status: "declared" | "subject-selection-only" | "not-recorded";
  note: string;
  streams: StreamRow[];
};

export type SemesterReport = {
  district: string;
  collegeName: string;
  yearOfAdmission: string | null;
  studentsAdmittedInFirstSemester: number | null;
  lastSemesterResultDeclared: number | null;
  percentageOfStudentsPassed: number | null;
  previousSemesters: PreviousSemesterRow[];
  limitations: string[];
};

export type Screen =
  | { kind: "list" }
  | { kind: "semesters"; year: string }
  | { kind: "streams"; year: string; semester: number; back: "list" | "semesters" }
  | { kind: "departments"; year: string; semester: number; stream: StreamRow["stream"]; back: "list" | "semesters" }
  | {
      kind: "students";
      year: string;
      semester: number;
      stream: StreamRow["stream"];
      department: string;
      back: "list" | "semesters";
    };
