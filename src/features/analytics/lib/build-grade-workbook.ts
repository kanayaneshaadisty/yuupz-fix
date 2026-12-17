import ExcelJS from "exceljs";

import type {
  GradeReportCourse,
  GradeReportTeacher,
  GradeSummaryRow,
} from "@/features/analytics/types/analytics";
import {
  setWorkbookAutoFilterRange,
  styleWorkbookBody,
  styleWorkbookHeader,
  styleWorkbookMeta,
  styleWorkbookTitle,
} from "@/lib/excel-workbook-format";

export async function buildCourseGradeWorkbook(
  course: GradeReportCourse,
  audience: "teacher" | "curriculum_coordinator",
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Yuupz LMS";
  workbook.subject = "Nilai tugas dan ujian yang sudah terbit";
  workbook.title = "Rekap akademik per course";

  const sheet = workbook.addWorksheet("Rekap nilai");
  const context = [course.class_name, course.subject_name, course.academic_year_name]
    .filter(Boolean)
    .join(" | ");
  sheet.addRow(["YUUPZ LMS | REKAP NILAI COURSE"]);
  sheet.mergeCells(1, 1, 1, Math.max(2, course.assessments.length + 2));
  sheet.addRow([
    `${course.course_name}${context ? ` | ${context}` : ""} | Nilai hanya untuk penilaian yang sudah terbit${audience === "teacher" ? " dalam course yang ditugaskan" : " sesuai cakupan Kurikulum"}.`,
  ]);
  sheet.mergeCells(2, 1, 2, Math.max(2, course.assessments.length + 2));
  sheet.addRow([
    "Siswa",
    "Identitas",
    ...course.assessments.map(
      (assessment) =>
        `${assessment.source_type === "assignment" ? "Tugas" : "Ujian online"}: ${assessment.title} (maks. ${assessment.max_score})`,
    ),
  ]);
  sheet.addRows(
    course.students.map((student) => [
      student.full_name,
      student.identifier,
      ...course.assessments.map((assessment) => {
        const result = student.results.find((item) => item.assessment_id === assessment.id);
        return resultCellValue(result);
      }),
    ]),
  );

  sheet.columns = [
    { width: 32 },
    { width: 22 },
    ...course.assessments.map(() => ({ width: 26 })),
  ];
  styleReportSheet(sheet, Math.max(2, course.assessments.length + 2));
  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    sheet.getCell(rowNumber, 2).numFmt = "@";
  }
  setWorkbookAutoFilterRange(sheet, 3, Math.max(2, course.assessments.length + 2));
  sheet.views = [{ state: "frozen", ySplit: 3, xSplit: 2, activeCell: "C4" }];
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function buildTeacherDirectoryWorkbook(
  teachers: GradeReportTeacher[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Yuupz LMS";
  workbook.subject = "Daftar Guru aktif dan jumlah course";
  workbook.title = "Daftar Guru Yuupz LMS";

  const sheet = workbook.addWorksheet("Daftar Guru");
  sheet.addRow(["YUUPZ LMS | DAFTAR GURU"]);
  sheet.mergeCells("A1:B1");
  sheet.addRow([
    "Nama Guru dan jumlah course aktif yang ditugaskan; tanpa data akun sensitif.",
  ]);
  sheet.mergeCells("A2:B2");
  sheet.addRow(["Nama Guru", "Course aktif"]);
  sheet.addRows(teachers.map((teacher) => [teacher.full_name, teacher.active_course_count]));
  sheet.columns = [{ width: 36 }, { width: 18 }];
  styleReportSheet(sheet, 2);
  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    sheet.getCell(rowNumber, 2).numFmt = "0";
  }
  setWorkbookAutoFilterRange(sheet, 3, 2);
  sheet.views = [{ state: "frozen", ySplit: 3, activeCell: "A4" }];
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function buildAnonymousGradeSummaryWorkbook(
  rows: GradeSummaryRow[],
  audience: "admin" | "headmaster",
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Yuupz LMS";
  workbook.subject = "Ringkasan nilai tugas terbit per course";
  workbook.title = "Ringkasan nilai tugas Yuupz LMS";

  const sheet = workbook.addWorksheet("Rekap tugas");
  sheet.addRow([
    audience === "admin"
      ? "YUUPZ LMS | REKAP TUGAS LINTAS KELAS"
      : "YUUPZ LMS | RINGKASAN NILAI TUGAS",
  ]);
  sheet.mergeCells("A1:F1");
  sheet.addRow([
    "Agregat nilai tugas yang sudah tercatat per course. Tidak memuat nama atau nilai individual siswa; nilai ujian tidak termasuk.",
  ]);
  sheet.mergeCells("A2:F2");
  sheet.addRow([
    "Course",
    "Kelas",
    "Mata pelajaran",
    "Tahun ajaran",
    "Nilai tercatat",
    "Rata-rata tugas (%)",
  ]);
  sheet.addRows(
    rows.map((row) => [
      row.course_name,
      row.class_name,
      row.subject_name,
      row.academic_year_name,
      row.graded_count,
      row.average_percentage,
    ]),
  );
  sheet.columns = [
    { width: 34 },
    { width: 20 },
    { width: 26 },
    { width: 20 },
    { width: 18 },
    { width: 22 },
  ];
  styleReportSheet(sheet, 6);
  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    sheet.getCell(rowNumber, 5).numFmt = "0";
    sheet.getCell(rowNumber, 6).numFmt = "0.0";
    if (sheet.getCell(rowNumber, 6).value === null) {
      sheet.getCell(rowNumber, 6).value = "Belum ada nilai";
    }
  }
  setWorkbookAutoFilterRange(sheet, 3, 6);
  sheet.views = [{ state: "frozen", ySplit: 3, activeCell: "A4" }];
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function styleReportSheet(sheet: ExcelJS.Worksheet, columnCount: number): void {
  sheet.getRow(1).height = 32;
  sheet.getRow(2).height = 30;
  sheet.getRow(3).height = 30;
  styleWorkbookTitle(sheet.getRow(1));
  styleWorkbookMeta(sheet.getRow(2));
  styleWorkbookHeader(sheet.getRow(3));
  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    styleWorkbookBody(sheet.getRow(rowNumber), rowNumber % 2 === 0);
  }
  for (let column = 1; column <= columnCount; column += 1) {
    sheet.getColumn(column).alignment = { vertical: "top", wrapText: true };
  }
}

function resultCellValue(
  result:
    | {
        status: "not_submitted" | "awaiting_grading" | "needs_revision" | "expired" | "graded";
        score: number | null;
      }
    | undefined,
): string | number {
  if (!result) return "Belum ada rekaman";
  if (result.status === "graded") return result.score ?? "Belum dinilai";
  switch (result.status) {
    case "not_submitted":
      return "Belum mengumpulkan";
    case "awaiting_grading":
      return "Menunggu penilaian";
    case "needs_revision":
      return "Perlu revisi";
    case "expired":
      return "Kedaluwarsa";
  }
}
