import { readFileSync } from "node:fs";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { StudentGender } from "../models/studentGender.model.js";

type GenderSheetRow = {
  "Roll No"?: string;
  Gender?: string;
  Category?: string;
};

const SHEETS = [
  { admissionYear: "2024", file: "../data/2024-gendersheet.json" },
  { admissionYear: "2025", file: "../data/2025-geneder-sheet.json" },
];

function sheetRows(file: string): Array<{ rollNo: string; gender: "Male" | "Female"; category: string }> {
  const parsed: unknown = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error(`${file} is not a list.`);
  }

  const rows: Array<{ rollNo: string; gender: "Male" | "Female"; category: string }> = [];
  for (const entry of parsed) {
    const row = entry as GenderSheetRow;
    const rollNo = row["Roll No"]?.trim() ?? "";
    const gender = row.Gender?.trim();
    if (!rollNo || (gender !== "Male" && gender !== "Female")) continue;
    rows.push({ rollNo, gender, category: row.Category?.trim() ?? "" });
  }
  return rows;
}

async function seedStudentGenders(): Promise<void> {
  await connectDatabase();
  await StudentGender.createIndexes();
  for (const sheet of SHEETS) {
    const rows = sheetRows(sheet.file);
    const result = await StudentGender.bulkWrite(
      rows.map((row) => ({
        updateOne: {
          filter: { admissionYear: sheet.admissionYear, rollNo: row.rollNo },
          update: {
            $set: {
              admissionYear: sheet.admissionYear,
              rollNo: row.rollNo,
              gender: row.gender,
              category: row.category,
            },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );
    console.log(
      `studentgenders ${sheet.admissionYear}: ${rows.length} rows, upserted ${result.upsertedCount}, updated ${result.modifiedCount}`,
    );
  }
  await disconnectDatabase();
}

seedStudentGenders().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Gender seed failed";
  console.error(message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "mongodb://[redacted]"));
  process.exitCode = 1;
});
