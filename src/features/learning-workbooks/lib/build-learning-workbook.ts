import ExcelJS from "exceljs";

import type {
  LearningWorkbookExport,
  WorkbookQuestionRow,
} from "@/features/learning-workbooks/types/learning-workbook";
import {
  setWorkbookAutoFilterRange,
  styleWorkbookBody,
  styleWorkbookHeader,
  styleWorkbookMeta,
  styleWorkbookTitle,
} from "@/lib/excel-workbook-format";

const MATERIAL_HEADERS = ["Judul", "Ringkasan", "Isi materi", "Urutan", "Menit baca"];
const ASSIGNMENT_HEADERS = [
  "Judul",
  "Instruksi",
  "Tenggat WIB (YYYY-MM-DD HH:mm)",
  "Skor maksimal",
  "Rubrik JSON opsional",
];
const QUIZ_HEADERS = [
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
];

const guideRows: [string, string][] = [
  ["Mulai di sini", "Cara menggunakan workbook"],
  [
    "1",
    "Isi baris pada sheet Materi, Tugas, atau Kuis. Baris contoh dapat diganti atau dihapus.",
  ],
  ["2", "Semua data yang diimpor menjadi draft. Tinjau kembali lalu publikasikan dari LMS."],
  [
    "3",
    "Judul dalam kategori yang sama harus unik dalam course. Satu baris bermasalah membatalkan seluruh impor.",
  ],
  ["4", "Tenggat tugas ditulis dalam WIB: YYYY-MM-DD HH:mm. Contoh: 2027-01-15 09:30."],
  ["5", "Kuis memakai pilihan A–D dan harus memiliki satu kunci jawaban yang benar."],
  [
    "6",
    "Rubrik tugas opsional menggunakan JSON array dengan id, title, description, dan max_score.",
  ],
  [
    "Batas file",
    "Maksimal 500 materi, 500 tugas, dan 500 pertanyaan; ukuran file maksimal 5 MiB.",
  ],
  [
    "Privasi",
    "Ekspor mencakup konten course, instruksi, kunci kuis, dan rubrik. Simpan di lokasi yang tepercaya.",
  ],
];

export async function buildLearningWorkbook(
  data: LearningWorkbookExport,
  courseName?: string,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Yuupz LMS";
  workbook.subject = "Materi, tugas, dan kuis pembelajaran";
  workbook.title = courseName
    ? `Ekspor pembelajaran · ${courseName}`
    : "Template pembelajaran Yuupz LMS";
  workbook.created = new Date();

  const guide = workbook.addWorksheet("Panduan");
  guide.addRow(["YUUPZ LMS · PUSAT DATA PEMBELAJARAN"]);
  guide.mergeCells("A1:B1");
  guide.addRow(["Template materi, tugas, dan kuis latihan untuk satu course."]);
  guide.mergeCells("A2:B2");
  guide.addRows(guideRows);
  guide.columns = [{ width: 18 }, { width: 112 }];
  guide.eachRow((row, rowNumber) => {
    row.height = rowNumber === 1 ? 34 : 32;
    row.alignment = { vertical: "top", wrapText: true };
    if (rowNumber === 1) styleWorkbookTitle(row);
    else if (rowNumber === 3) styleWorkbookHeader(row);
    else styleWorkbookBody(row, rowNumber % 2 === 0);
  });

  const metadata = courseName
    ? `Course: ${courseName} · Data draft, status, dan konten course disertakan sesuai hak akses.`
    : "Satu baris untuk satu data. Data hasil impor disimpan sebagai draft.";
  const materials = createSheet(
    workbook,
    "Materi",
    MATERIAL_HEADERS,
    metadata,
    [32, 45, 72, 12, 14],
  );
  materials.addRows(
    data.materials.map((item) => [
      item.title,
      item.description,
      item.content,
      item.position,
      item.estimatedMinutes,
    ]),
  );
  styleBodyRows(materials);

  const assignments = createSheet(
    workbook,
    "Tugas",
    ASSIGNMENT_HEADERS,
    metadata,
    [32, 72, 28, 16, 72],
  );
  assignments.addRows(
    data.assignments.map((item) => [
      item.title,
      item.instructions,
      formatWib(item.dueAt),
      item.maxScore,
      item.rubricJson ?? "",
    ]),
  );
  styleBodyRows(assignments);

  const quizzes = createSheet(
    workbook,
    "Kuis",
    QUIZ_HEADERS,
    courseName
      ? `Course: ${courseName} · Setiap baris mewakili satu soal kuis latihan.`
      : "Satu baris untuk satu pertanyaan. Ulangi pengaturan yang sama untuk setiap kuis.",
    [30, 46, 15, 12, 34, 64, 12, 34, 34, 34, 34, 16, 48],
  );
  quizzes.addRows(
    data.quizzes.flatMap((quiz) =>
      quiz.questions.map((question) => [
        quiz.title,
        quiz.instructions,
        quiz.maxAttempts,
        quiz.position,
        quiz.materialTitle,
        question.prompt,
        question.points,
        optionAt(question, 0),
        optionAt(question, 1),
        optionAt(question, 2),
        optionAt(question, 3),
        question.correctOption >= 0 && question.correctOption < 4
          ? String.fromCharCode(65 + question.correctOption)
          : "",
        question.explanation,
      ]),
    ),
  );
  styleBodyRows(quizzes);

  const result = await workbook.xlsx.writeBuffer();
  return Buffer.from(result);
}

function createSheet(
  workbook: ExcelJS.Workbook,
  name: string,
  headers: string[],
  note: string,
  widths: number[],
): ExcelJS.Worksheet {
  const worksheet = workbook.addWorksheet(name);
  worksheet.addRow([`YUUPZ LMS · ${name.toLocaleUpperCase("id-ID")}`]);
  worksheet.mergeCells(1, 1, 1, headers.length);
  worksheet.addRow([note]);
  worksheet.mergeCells(2, 1, 2, headers.length);
  worksheet.addRow(headers);
  worksheet.views = [{ state: "frozen", ySplit: 3, activeCell: "A4" }];
  worksheet.columns = widths.map((width) => ({ width }));
  worksheet.getRow(1).height = 34;
  worksheet.getRow(2).height = 32;
  worksheet.getRow(3).height = 30;
  styleWorkbookTitle(worksheet.getRow(1));
  styleWorkbookMeta(worksheet.getRow(2));
  styleWorkbookHeader(worksheet.getRow(3));
  return worksheet;
}

function styleBodyRows(worksheet: ExcelJS.Worksheet): void {
  for (let rowNumber = 4; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    styleWorkbookBody(worksheet.getRow(rowNumber), rowNumber % 2 === 0);
  }
  setWorkbookAutoFilterRange(worksheet, 3, worksheet.columnCount);
}

function optionAt(question: WorkbookQuestionRow, index: number): string {
  return question.options[index] ?? "";
}

function formatWib(value: Date): string {
  const wib = new Date(value.getTime() + 7 * 60 * 60 * 1000);
  const year = wib.getUTCFullYear();
  const month = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const day = String(wib.getUTCDate()).padStart(2, "0");
  const hour = String(wib.getUTCHours()).padStart(2, "0");
  const minute = String(wib.getUTCMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minute}`;
}
