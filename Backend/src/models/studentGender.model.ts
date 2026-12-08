import mongoose, { Schema, type Model } from "mongoose";

export type StudentGenderRecord = {
  admissionYear: string;
  rollNo: string;
  gender: "Male" | "Female";
  category: string;
};

const studentGenderSchema = new Schema<StudentGenderRecord>(
  {
    admissionYear: { type: String, required: true },
    rollNo: { type: String, required: true },
    gender: { type: String, required: true, enum: ["Male", "Female"] },
    category: { type: String, default: "" },
  },
  {
    collection: "studentgenders",
    versionKey: false,
    autoIndex: false,
    autoCreate: false,
  },
);

studentGenderSchema.index({ admissionYear: 1, rollNo: 1 }, { unique: true });

export const StudentGender: Model<StudentGenderRecord> =
  (mongoose.models.StudentGender as Model<StudentGenderRecord> | undefined) ??
  mongoose.model<StudentGenderRecord>("StudentGender", studentGenderSchema);

export type StudentSheetProfile = {
  gender: "Male" | "Female";
  category: string | null;
};

export async function readStudentGenders(): Promise<Map<string, StudentSheetProfile>> {
  const documents = await StudentGender.find({ admissionYear: { $in: ["2024", "2025"] } })
    .select({ rollNo: 1, gender: 1, category: 1, _id: 0 })
    .lean();
  const genders = new Map<string, StudentSheetProfile>();
  for (const document of documents) {
    if (document.gender !== "Male" && document.gender !== "Female") continue;
    const category = document.category?.trim() ?? "";
    genders.set(document.rollNo, {
      gender: document.gender,
      category: category.length > 0 ? category : null,
    });
  }
  return genders;
}
