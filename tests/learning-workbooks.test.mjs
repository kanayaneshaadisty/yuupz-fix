import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { test } from "node:test";
import ExcelJS from "exceljs";

import { buildLearningWorkbook } from "../src/features/learning-workbooks/lib/build-learning-workbook.ts";
import {
  LearningWorkbookParseError,
  MAX_WORKBOOK_BYTES,
  parseLearningWorkbook,
} from "../src/features/learning-workbooks/lib/parse-learning-workbook.ts";

const headers = {
  Materi: ["Judul", "Ringkasan", "Isi materi", "Urutan", "Menit baca"],
  Tugas: [
    "Judul",
    "Instruksi",
    "Tenggat WIB (YYYY-MM-DD HH:mm)",
    "Skor maksimal",
    "Rubrik JSON opsional",
  ],
  Kuis: [
    "Judul kuis",
    "Petunjuk kuis",
    "Maks. percobaan",
    "Urutan",
    "Materi terkait (judul opsional)",
    "Pertanyaan",
    "Poin",
    "Pilihan A",
    "Pilihan B",
    "Pilihan C",
    "Pilihan D",
    "Kunci (A-D)",
    "Pembahasan",
  ],
};

test("Yuupz template and exported workbook round-trip through the strict parser", async () => {
  const now = new Date("2026-12-02T00:00:00.000Z");
  const workbookBuffer = await buildLearningWorkbook(
    {
      materials: [
        {
          title: "Materi uji",
          description: "Ringkasan singkat",
          content: "Isi materi utama",
          position: 2,
          estimatedMinutes: 8,
        },
      ],
      assignments: [
        {
          title: "Tugas uji",
          instructions: "Kerjakan latihan",
          dueAt: new Date("2027-01-15T02:30:00.000Z"),
          maxScore: 100,
          rubricJson: null,
        },
      ],
      quizzes: [
        {
          title: "Kuis uji",
          instructions: "Pilih satu jawaban",
          maxAttempts: 3,
          position: 1,
          materialTitle: "Materi uji",
          questions: [
            {
              prompt: "Berapakah 6 × 7?",
              points: 2,
              options: ["42", "36", "48"],
              correctOption: 0,
              explanation: "6 dikali 7 sama dengan 42.",
            },
          ],
        },
      ],
    },
    "Matematika Terapan · XII RPL 1",
  );

  const parsed = await parseLearningWorkbook(workbookBuffer, now);
  assert.equal(parsed.materials[0]?.estimatedMinutes, 8);
  assert.equal(parsed.assignments[0]?.dueAt.toISOString(), "2027-01-15T02:30:00.000Z");
  assert.equal(parsed.quizzes[0]?.questions[0]?.correctOption, 0);
  assert.equal(parsed.quizzes[0]?.materialTitle, "Materi uji");

  const exported = new ExcelJS.Workbook();
  await exported.xlsx.load(workbookBuffer);
  assert.ok(!exported.getWorksheet("Panduan")?.autoFilter);
  assert.equal(exported.getWorksheet("Materi")?.autoFilter, "A3:E4");
  assert.equal(exported.getWorksheet("Tugas")?.autoFilter, "A3:E4");
  assert.equal(exported.getWorksheet("Kuis")?.autoFilter, "A3:M4");

  const template = await buildLearningWorkbook({ materials: [], assignments: [], quizzes: [] });
  const emptyTemplate = new ExcelJS.Workbook();
  await emptyTemplate.xlsx.load(template);
  assert.equal(emptyTemplate.getWorksheet("Materi")?.autoFilter, "A3:E3");
  await assert.rejects(parseLearningWorkbook(template, now), {
    name: "LearningWorkbookParseError",
    message: /belum berisi materi, tugas, atau pertanyaan kuis/i,
  });
});

test("parser rejects malformed, oversized, formula, and mismatched workbooks", async () => {
  const now = new Date("2026-12-02T00:00:00.000Z");
  await assert.rejects(
    parseLearningWorkbook(Buffer.from("not an xlsx"), now),
    LearningWorkbookParseError,
  );
  await assert.rejects(
    parseLearningWorkbook(Buffer.alloc(MAX_WORKBOOK_BYTES + 1), now),
    /maksimal 5 MiB/i,
  );
  const compressedBomb = createSingleEntryZip(
    Buffer.alloc(25 * 1024 * 1024, 65),
    24 * 1024 * 1024,
  );
  assert.ok(compressedBomb.length < MAX_WORKBOOK_BYTES);
  await assert.rejects(parseLearningWorkbook(compressedBomb, now), /24 MiB|Arsip XLSX rusak/i);

  const formulaWorkbook = await createInputWorkbook();
  formulaWorkbook.getWorksheet("Materi").getCell("A4").value = {
    formula: 'HYPERLINK("https://invalid")',
  };
  await assert.rejects(
    parseLearningWorkbook(await toBuffer(formulaWorkbook), now),
    /formula atau tipe sel/i,
  );

  const mismatchedWorkbook = await createInputWorkbook();
  mismatchedWorkbook.getWorksheet("Materi").getCell("A3").value = "Judul salah";
  await assert.rejects(
    parseLearningWorkbook(await toBuffer(mismatchedWorkbook), now),
    /Header kolom 1 pada sheet Materi/i,
  );
});

test("parser validates WIB deadlines, quiz settings, answer keys, and rubric totals", async () => {
  const now = new Date("2026-12-02T00:00:00.000Z");
  const invalidDate = await createInputWorkbook();
  invalidDate.getWorksheet("Tugas").addRow(["Tugas", "Instruksi", "2027-02-30 09:30", 100, ""]);
  await assert.rejects(
    parseLearningWorkbook(await toBuffer(invalidDate), now),
    /tenggat WIB harus valid/i,
  );

  const invalidQuiz = await createInputWorkbook();
  invalidQuiz
    .getWorksheet("Kuis")
    .addRow(["Kuis", "Petunjuk", 3, 1, "", "Pertanyaan", 1, "A", "B", "", "", "D", ""]);
  await assert.rejects(
    parseLearningWorkbook(await toBuffer(invalidQuiz), now),
    /kunci jawaban/i,
  );

  const rubric = await createInputWorkbook();
  rubric
    .getWorksheet("Tugas")
    .addRow([
      "Tugas",
      "Instruksi",
      "2027-02-01 09:30",
      100,
      JSON.stringify([
        { id: "one", title: "Analisis", description: "Kejelasan", max_score: 40 },
      ]),
    ]);
  await assert.rejects(
    parseLearningWorkbook(await toBuffer(rubric), now),
    /jumlah poin rubrik/i,
  );
});

async function createInputWorkbook() {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet("Panduan");
  for (const [name, columns] of Object.entries(headers)) {
    const sheet = workbook.addWorksheet(name);
    sheet.addRow([`YUUPZ LMS · ${name}`]);
    sheet.addRow(["Catatan penggunaan workbook"]);
    sheet.addRow(columns);
  }
  return workbook;
}

async function toBuffer(workbook) {
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function createSingleEntryZip(contents, declaredSize) {
  const name = Buffer.from("xl/worksheets/sheet1.xml");
  const compressed = deflateRawSync(contents);
  const local = Buffer.alloc(30 + name.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(declaredSize, 22);
  local.writeUInt16LE(name.length, 26);
  name.copy(local, 30);

  const central = Buffer.alloc(46 + name.length);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(compressed.length, 20);
  central.writeUInt32LE(declaredSize, 24);
  central.writeUInt16LE(name.length, 28);
  name.copy(central, 46);

  const centralOffset = local.length + compressed.length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(centralOffset, 16);
  return Buffer.concat([local, compressed, central, end]);
}
