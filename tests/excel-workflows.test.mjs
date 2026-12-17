import assert from "node:assert/strict";
import { test } from "node:test";
import ExcelJS from "exceljs";

import {
  buildAnonymousGradeSummaryWorkbook,
  buildCourseGradeWorkbook,
  buildTeacherDirectoryWorkbook,
} from "../src/features/analytics/lib/build-grade-workbook.ts";
import {
  buildUserDirectoryWorkbook,
  buildUserImportTemplate,
} from "../src/features/users/lib/build-user-workbook.ts";
import { parseUserWorkbook } from "../src/features/users/lib/parse-user-workbook.ts";

test("template impor pengguna mempertahankan identitas teks dan validasi peran", async () => {
  const workbook = await loadWorkbook(await buildUserImportTemplate());
  const sheet = workbook.getWorksheet("Pengguna");

  assert.ok(sheet);
  // Row 4 is the example row, followed by 100 fillable rows (5-104).
  assert.equal(sheet.autoFilter, "A3:D104");
  assert.equal(sheet.getCell("A4").numFmt, "@");
  assert.equal(sheet.getCell("D4").numFmt, "@");
  assert.equal(sheet.getCell("C4").dataValidation.type, "list");
  assert.equal(sheet.getCell("C104").dataValidation.type, "list");
  assert.equal(
    sheet.getCell("C4").dataValidation.formulae[0],
    sheet.getCell("C104").dataValidation.formulae[0],
  );
  sheet.getRow(4).values = ["001234", "Siswa Contoh", "Siswa", "sandi-demo-123"];
  const parsed = await parseUserWorkbook(await workbookBuffer(workbook));
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0]?.input.identifier, "001234");
  assert.equal(parsed[0]?.input.role, "student");
  assert.equal(parsed[0]?.input.temporary_password, "sandi-demo-123");
  assert.equal(sheet.getCell("C105").dataValidation, undefined);
});

test("impor menolak identitas angka dan duplikat tanpa mengabaikan baris yang bermasalah", async () => {
  const numericWorkbook = await loadWorkbook(await buildUserImportTemplate());
  const numericSheet = numericWorkbook.getWorksheet("Pengguna");
  assert.ok(numericSheet);
  numericSheet.getRow(4).values = [1234, "Siswa Contoh", "Siswa", "sandi-demo-123"];
  await assert.rejects(
    parseUserWorkbook(await workbookBuffer(numericWorkbook)),
    /Identitas harus berupa teks/,
  );

  const duplicateWorkbook = await loadWorkbook(await buildUserImportTemplate());
  const sheet = duplicateWorkbook.getWorksheet("Pengguna");
  assert.ok(sheet);
  sheet.getRow(4).values = ["Siswa01", "Siswa Satu", "Siswa", "sandi-demo-123"];
  sheet.getRow(5).values = ["siswa01", "Siswa Dua", "Siswa", "sandi-demo-456"];
  await assert.rejects(
    parseUserWorkbook(await workbookBuffer(duplicateWorkbook)),
    /Baris 5: identitas sama dengan baris 4/,
  );
});

test("ekspor akun memakai filter data dan hanya memuat kolom yang aman", async () => {
  const workbook = await loadWorkbook(
    await buildUserDirectoryWorkbook([
      {
        identifier: "guru-001",
        full_name: "Guru Contoh",
        role: "teacher",
        status: "active",
        created_at: new Date("2026-12-01T00:00:00.000Z"),
      },
    ]),
  );
  const sheet = workbook.getWorksheet("Pengguna");

  assert.ok(sheet);
  assert.equal(sheet.autoFilter, "A3:E4");
  assert.deepEqual(sheet.getRow(3).values.slice(1), [
    "Nama lengkap",
    "Identitas",
    "Peran",
    "Status akun",
    "Dibuat pada",
  ]);
  assert.equal(sheet.getCell("B4").value, "guru-001");
  assert.equal(sheet.getCell("E4").numFmt, "dd mmm yyyy");
  assert.ok(sheet.getCell("E4").value instanceof Date);
  const exportedValues = sheet.getSheetValues().flat(Infinity).join(" ").toLowerCase();
  assert.doesNotMatch(exportedValues, /password|passwordhash|sandi-demo/);
});

test("ekspor laporan lima role menjaga zero, state belum dinilai, dan agregat anonim", async () => {
  const course = {
    course_id: "course-demo",
    course_name: "Matematika XII",
    academic_year_name: "2026/2027",
    class_name: "XII RPL",
    subject_name: "Matematika",
    teacher_names: ["Guru Contoh"],
    assessments: [
      { id: "assignment-1", source_type: "assignment", title: "Tugas Nol", max_score: 100 },
    ],
    students: [
      {
        id: "student-1",
        full_name: "Siswa Demo",
        identifier: "000123",
        results: [{ assessment_id: "assignment-1", status: "graded", score: 0 }],
      },
      {
        id: "student-2",
        full_name: "Siswa Pending",
        identifier: "000124",
        results: [{ assessment_id: "assignment-1", status: "awaiting_grading", score: null }],
      },
    ],
  };
  const teacherWorkbook = await loadWorkbook(await buildCourseGradeWorkbook(course, "teacher"));
  const teacherSheet = teacherWorkbook.getWorksheet("Rekap nilai");
  assert.ok(teacherSheet);
  assert.deepEqual(teacherSheet.autoFilter, "A3:C5");
  assert.equal(teacherSheet.getCell("C4").value, 0);
  assert.equal(teacherSheet.getCell("C5").value, "Menunggu penilaian");

  const teachersWorkbook = await loadWorkbook(
    await buildTeacherDirectoryWorkbook([{ full_name: "Guru Contoh", active_course_count: 2 }]),
  );
  assert.equal(teachersWorkbook.getWorksheet("Daftar Guru")?.autoFilter, "A3:B4");

  const summaryRows = [
    {
      course_id: "course-demo",
      course_name: "Matematika XII",
      academic_year_name: "2026/2027",
      class_name: "XII RPL",
      subject_name: "Matematika",
      graded_count: 1,
      average_percentage: 0,
    },
    {
      course_id: "course-empty",
      course_name: "Fisika XII",
      academic_year_name: "2026/2027",
      class_name: "XII RPL",
      subject_name: "Fisika",
      graded_count: 0,
      average_percentage: null,
    },
  ];
  for (const audience of ["admin", "headmaster"]) {
    const summaryWorkbook = await loadWorkbook(
      await buildAnonymousGradeSummaryWorkbook(summaryRows, audience),
    );
    const summary = summaryWorkbook.getWorksheet("Rekap tugas");
    assert.ok(summary);
    assert.equal(summary.autoFilter, "A3:F5");
    assert.equal(summary.getCell("F4").value, 0);
    assert.equal(summary.getCell("F5").value, "Belum ada nilai");
    assert.doesNotMatch(
      summary.getSheetValues().flat(Infinity).join(" "),
      /Siswa Demo|000123|Siswa Pending/,
    );
    assert.match(String(summary.getCell("A2").value), /nilai ujian tidak termasuk/);
  }
});

async function loadWorkbook(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return workbook;
}

async function workbookBuffer(workbook) {
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
