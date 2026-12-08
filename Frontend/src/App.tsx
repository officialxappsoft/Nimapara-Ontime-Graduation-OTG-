import { useEffect, useState } from "react";
import { fetchOtgList, fetchPreviousSemesters } from "./otg/api.ts";
import { formatCount, formatPercent, romanSemester, semesterLabel } from "./otg/format.ts";
import type { DepartmentRow, OtgListRow, OtgOverview, Screen, SemesterReport, StreamRow } from "./otg/types.ts";

function App() {
  const [screen, setScreen] = useState<Screen>({ kind: "list" });
  const [overview, setOverview] = useState<OtgOverview | null>(null);
  const [reports, setReports] = useState<Record<string, SemesterReport>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reportYear = screen.kind === "list" ? null : screen.year;
  const report = reportYear ? reports[reportYear] ?? null : null;

  useEffect(() => {
    const cached =
      screen.kind === "streams" ||
      screen.kind === "departments" ||
      screen.kind === "students" ||
      (screen.kind === "list" && overview !== null) ||
      (screen.kind === "semesters" && reports[screen.year] !== undefined);
    if (cached) {
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const year = screen.kind === "semesters" ? screen.year : null;
    setLoading(true);
    setError(null);

    const request = year
      ? fetchPreviousSemesters(year, controller.signal).then((nextReport) => {
          if (!controller.signal.aborted) {
            setReports((current) => ({ ...current, [year]: nextReport }));
          }
        })
      : fetchOtgList(controller.signal).then((nextOverview) => {
          if (!controller.signal.aborted) setOverview(nextOverview);
        });

    request
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "The OTG service could not be reached.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [overview, reports, screen]);

  const selectedYear =
    screen.kind === "streams" || screen.kind === "departments" || screen.kind === "students" ? screen.year : null;
  const selectedSemester =
    screen.kind === "streams" || screen.kind === "departments" || screen.kind === "students"
      ? screen.semester
      : null;
  const selectedRow = selectedYear
    ? overview?.rows.find((row) => row.yearOfAdmission === selectedYear)
    : undefined;
  const selectedStreams =
    selectedYear === null || selectedSemester === null
      ? undefined
      : report?.yearOfAdmission === selectedYear
        ? report.previousSemesters.find((semester) => semester.semester === selectedSemester)?.streams
          ?? (selectedRow?.lastSemesterResultDeclared === selectedSemester ? selectedRow.streams : undefined)
        : selectedRow?.lastSemesterResultDeclared === selectedSemester
          ? selectedRow.streams
          : undefined;
  const selectedStream =
    screen.kind === "departments" || screen.kind === "students"
      ? selectedStreams?.find((stream) => stream.stream === screen.stream)
      : undefined;
  const selectedDepartment =
    screen.kind === "students"
      ? selectedStream?.departments.find((department) => department.department === screen.department)
      : undefined;

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">OTG</span>
          <div>
            <strong>Nimapara Autonomous College</strong>
            <span>Nimapara, Puri</span>
          </div>
        </div>
        <nav className="nav">
          <button type="button" className="home-link" onClick={() => setScreen({ kind: "list" })}>
            Home
          </button>
          <button type="button" className="otg-button" onClick={() => setScreen({ kind: "list" })}>
            On Time Graduation List
          </button>
        </nav>
      </header>

      <main>
        {loading ? <p className="status">Loading graduation records…</p> : null}
        {error ? (
          <p className="status error" role="alert">
            {error}
          </p>
        ) : null}

        {!loading && !error && screen.kind === "list" && overview ? (
          <GraduationList overview={overview} onOpen={setScreen} />
        ) : null}

        {!loading && !error && screen.kind === "semesters" && report ? (
          <PreviousSemesters
            report={report}
            onBack={() => setScreen({ kind: "list" })}
            onOpenStreams={(semester) =>
              report.yearOfAdmission &&
              setScreen({
                kind: "streams",
                year: report.yearOfAdmission,
                semester,
                back: "semesters",
              })
            }
          />
        ) : null}

        {!loading && !error && screen.kind === "streams" && selectedRow && selectedStreams ? (
          <StreamList
            row={selectedRow}
            streams={selectedStreams}
            semester={screen.semester}
            backLabel={screen.back === "semesters" ? "Back to semesters" : "Back to list"}
            onBack={() =>
              setScreen(screen.back === "semesters" ? { kind: "semesters", year: screen.year } : { kind: "list" })
            }
            onOpenDepartments={(stream) =>
              setScreen({
                kind: "departments",
                year: screen.year,
                semester: screen.semester,
                stream,
                back: screen.back,
              })
            }
          />
        ) : null}

        {!loading && !error && screen.kind === "departments" && selectedRow && selectedStream ? (
          <DepartmentList
            row={selectedRow}
            stream={selectedStream}
            semester={screen.semester}
            onBack={() =>
              setScreen({
                kind: "streams",
                year: screen.year,
                semester: screen.semester,
                back: screen.back,
              })
            }
            onOpenStudents={(department) =>
              setScreen({
                kind: "students",
                year: screen.year,
                semester: screen.semester,
                stream: screen.stream,
                department,
                back: screen.back,
              })
            }
          />
        ) : null}

        {!loading && !error && screen.kind === "students" && selectedRow && selectedStream && selectedDepartment ? (
          <StudentList
            department={selectedDepartment}
            stream={selectedStream}
            semester={screen.semester}
            year={selectedRow.yearOfAdmission}
            onBack={() =>
              setScreen({
                kind: "departments",
                year: screen.year,
                semester: screen.semester,
                stream: screen.stream,
                back: screen.back,
              })
            }
          />
        ) : null}
      </main>

      <footer>
        <p>Copyright © 2026 NIMAPARA AUTONOMOUS COLLEGE, NIMAPARA, ODISHA</p>
        <p>POWERED BY : Xappsoft Technologies</p>
      </footer>
    </div>
  );
}

function GraduationList({
  overview,
  onOpen,
}: {
  overview: OtgOverview;
  onOpen: (screen: Screen) => void;
}) {
  return (
    <section className="home-list">
      <div className="page-heading">
        <h1>On Time Graduation</h1>
        <p>Admission-year results for Arts, Science, and Commerce.</p>
      </div>
      <div className="table-wrap">
        <table className="otg-table">
          <thead>
            <tr>
              <th>District</th>
              <th>Name Of The College</th>
              <th>Year of Admission</th>
              <th>Student Admitted In 1st Semester</th>
              <th>Last Semester For Which Result Declared</th>
              <th>Percentage of Student Passed</th>
            </tr>
          </thead>
          <tbody>
            {overview.rows.map((row) => (
              <tr key={row.yearOfAdmission ?? "unknown"}>
                <td>{row.district}</td>
                <td className="college">{row.collegeName}</td>
                <td>{row.yearOfAdmission ?? "—"}</td>
                <td>
                  <button
                    type="button"
                    className="figure"
                    onClick={() =>
                      row.yearOfAdmission &&
                      row.lastSemesterResultDeclared !== null &&
                      onOpen({
                        kind: "streams",
                        year: row.yearOfAdmission,
                        semester: row.lastSemesterResultDeclared,
                        back: "list",
                      })
                    }
                  >
                    {formatCount(row.studentsAdmittedInFirstSemester)}
                  </button>
                </td>
                <td className="semester-cell">
                  <div>
                    {row.lastSemesterResultDeclared === null || !row.yearOfAdmission ? (
                      "—"
                    ) : (
                      <button
                        type="button"
                        className="figure"
                        onClick={() =>
                          onOpen({
                            kind: "streams",
                            year: row.yearOfAdmission ?? "",
                            semester: row.lastSemesterResultDeclared ?? 0,
                            back: "list",
                          })
                        }
                      >
                        {semesterLabel(row.lastSemesterResultDeclared)} Semester
                      </button>
                    )}
                  </div>
                  {row.yearOfAdmission ? (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => onOpen({ kind: "semesters", year: row.yearOfAdmission ?? "" })}
                    >
                      Click here for Previous Semester
                    </button>
                  ) : null}
                </td>
                <td>
                  {row.percentageOfStudentsPassed === null || !row.yearOfAdmission ? (
                    formatPercent(row.percentageOfStudentsPassed)
                  ) : (
                    <button
                      type="button"
                      className="figure"
                      onClick={() =>
                      onOpen({
                        kind: "streams",
                        year: row.yearOfAdmission ?? "",
                        semester: row.lastSemesterResultDeclared ?? 0,
                        back: "list",
                      })
                    }
                    >
                      {formatPercent(row.percentageOfStudentsPassed)}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PreviousSemesters({
  report,
  onBack,
  onOpenStreams,
}: {
  report: SemesterReport;
  onBack: () => void;
  onOpenStreams: (semester: number) => void;
}) {
  const missing = report.previousSemesters.filter((row) => row.percentageOfStudentsPassed === null);

  return (
    <section className="home-list">
      <BackButton label="Back to list" onClick={onBack} />
      <div className="page-heading">
        <h1>Previous semesters</h1>
        <p>Admission year {report.yearOfAdmission ?? "—"}</p>
      </div>
      <div className="table-wrap">
        <table className="otg-table">
          <thead>
            <tr>
              <th>Year of Admission</th>
              <th>Student Admitted In 1st Semester</th>
              <th>Semester</th>
              <th>Percentage of Student Passed</th>
            </tr>
          </thead>
          <tbody>
            {report.previousSemesters.map((row) => (
              <tr key={row.semester}>
                <td>{row.yearOfAdmission ?? "—"}</td>
                <td>{formatCount(row.studentsAdmittedInFirstSemester)}</td>
                <td>
                  <button type="button" className="figure" onClick={() => onOpenStreams(row.semester)}>
                    {semesterLabel(row.semester)} Semester
                  </button>
                </td>
                <td>
                  <button type="button" className="figure" onClick={() => onOpenStreams(row.semester)}>
                    {formatPercent(row.percentageOfStudentsPassed)}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {missing.map((row) =>
        row.note ? (
          <p className="scope" key={row.semester}>
            Semester {row.semester}: {row.note}
          </p>
        ) : null,
      )}
    </section>
  );
}

function resultTitle(semester: number | null): string {
  if (semester === null) return "List of on time graduation";
  return `Result up to Semester - ${romanSemester(semester)} (LIST OF ON TIME GRADUATION LIST)`;
}

function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="back" onClick={onClick}>
      <svg className="back-icon" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M12.5 4.5 7 10l5.5 5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {label}
    </button>
  );
}

function StreamList({
  row,
  streams,
  semester,
  backLabel,
  onBack,
  onOpenDepartments,
}: {
  row: OtgListRow;
  streams: StreamRow[];
  semester: number;
  backLabel: string;
  onBack: () => void;
  onOpenDepartments: (stream: StreamRow["stream"]) => void;
}) {
  return (
    <section>
      <BackButton label={backLabel} onClick={onBack} />
      <h1 className="result-title">{resultTitle(semester)}</h1>
      <div className="table-wrap">
        <table className="otg-table">
          <thead>
            <tr>
              <th>District</th>
              <th>Name Of The College</th>
              <th>Year of Admission</th>
              <th>Stream</th>
              <th>Student Admitted In 1st Semester</th>
              <th>Percentage of Student Passed</th>
            </tr>
          </thead>
          <tbody>
            {streams.map((stream) => (
              <tr key={stream.stream}>
                <td>{row.district}</td>
                <td>{row.collegeName}, Nimapara</td>
                <td>{row.yearOfAdmission ?? "—"}</td>
                <td>
                  <button type="button" className="figure" onClick={() => onOpenDepartments(stream.stream)}>
                    {stream.stream}
                  </button>
                </td>
                <td>
                  <button type="button" className="figure" onClick={() => onOpenDepartments(stream.stream)}>
                    {formatCount(stream.studentsAdmittedInFirstSemester)}
                  </button>
                </td>
                <td>{formatPercent(stream.percentageOfStudentsPassed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DepartmentList({
  row,
  stream,
  semester,
  onBack,
  onOpenStudents,
}: {
  row: OtgListRow;
  stream: StreamRow;
  semester: number;
  onBack: () => void;
  onOpenStudents: (department: string) => void;
}) {
  return (
    <section>
      <BackButton label={`Back to ${stream.stream}`} onClick={onBack} />
      <h1 className="result-title">
        {resultTitle(semester)}, {stream.stream}
      </h1>
      <div className="table-wrap">
        <table className="otg-table">
          <thead>
            <tr>
              <th>District</th>
              <th>Name Of The College</th>
              <th>Year of Admission</th>
              <th>Department</th>
              <th>Student Admitted In 1st Semester</th>
              <th>Percentage of Student Passed</th>
            </tr>
          </thead>
          <tbody>
            {stream.departments.map((department) => (
              <tr key={department.department}>
                <td>{row.district}</td>
                <td>{row.collegeName}, Nimapara</td>
                <td>{row.yearOfAdmission ?? "—"}</td>
                <td>
                  <button
                    type="button"
                    className="figure"
                    onClick={() => onOpenStudents(department.department)}
                  >
                    {department.department}
                  </button>
                </td>
                <td>
                  <button
                    type="button"
                    className="figure"
                    onClick={() => onOpenStudents(department.department)}
                  >
                    {formatCount(department.studentsAdmittedInFirstSemester)}
                  </button>
                </td>
                <td>{formatPercent(department.percentageOfStudentsPassed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function StudentList({
  department,
  stream,
  semester,
  year,
  onBack,
}: {
  department: DepartmentRow;
  stream: StreamRow;
  semester: number;
  year: string | null;
  onBack: () => void;
}) {
  const students = department.students ?? [];

  return (
    <section className="roster">
      <BackButton label={`Back to ${stream.stream}`} onClick={onBack} />
      <div className="roster-head">
        <div>
          <p className="roster-kicker">
            Admission year {year ?? "—"} · {stream.stream} · Semester {romanSemester(semester)}
          </p>
          <h1>{department.department}</h1>
        </div>
        <p className="roster-count">
          <strong>{formatCount(students.length)}</strong>
          <span>{students.length === 1 ? "Student" : "Students"}</span>
        </p>
      </div>
      <div className="table-wrap">
        <table className="otg-table names">
          <thead>
            <tr>
              <th className="serial">No.</th>
              <th>Name of the Student</th>
              <th className="gender">Gender</th>
              <th className="category">Category</th>
            </tr>
          </thead>
          <tbody>
            {students.length === 0 ? (
              <tr>
                <td className="serial">—</td>
                <td className="student-name">No student names are stored for this department.</td>
                <td className="student-gender">—</td>
                <td className="student-category">—</td>
              </tr>
            ) : (
              students.map((student, index) => (
                <tr key={`${department.department}-${index}`}>
                  <td className="serial">{String(index + 1).padStart(2, "0")}</td>
                  <td className="student-name">{student.name}</td>
                  <td className="student-gender">{student.gender ?? "—"}</td>
                  <td className="student-category">{student.category ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default App;
