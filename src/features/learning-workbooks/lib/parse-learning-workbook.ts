import ExcelJS from "exceljs";
import * as yauzl from "yauzl";

import type {
  ParsedLearningWorkbook,
  WorkbookAssignmentRow,
  WorkbookMaterialRow,
  WorkbookQuizRow,
  WorkbookRubricCriterion,
} from "@/features/learning-workbooks/types/learning-workbook";

export const MAX_WORKBOOK_BYTES = 5 * 1024 * 1024;
export const MAX_WORKBOOK_EXPANDED_BYTES = 24 * 1024 * 1024;
export const MAX_WORKBOOK_ROWS = 500;

const MAX_ZIP_ENTRIES = 256;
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
const ALLOWED_SHEETS = new Set(["Panduan", "Materi", "Tugas", "Kuis"]);
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export class LearningWorkbookParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LearningWorkbookParseError";
  }
}

export async function parseLearningWorkbook(
  data: Buffer,
  now = new Date(),
): Promise<ParsedLearningWorkbook> {
  await validateXlsxWorkbookArchive(data);

  let workbook: ExcelJS.Workbook;
  try {
    workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(
      Buffer.from(data) as unknown as Parameters<typeof workbook.xlsx.load>[0],
    );
  } catch {
    throw new LearningWorkbookParseError("File bukan workbook XLSX yang dapat dibaca.");
  }

  for (const worksheet of workbook.worksheets) {
    if (!ALLOWED_SHEETS.has(worksheet.name)) {
      throw new LearningWorkbookParseError(
        `Sheet “${worksheet.name}” tidak dikenali. Gunakan template Yuupz LMS.`,
      );
    }
  }

  const materials = readRows(workbook, "Materi", MATERIAL_HEADERS).flatMap(
    (row, index): WorkbookMaterialRow[] => {
      if (isBlankRow(row)) return [];
      const item = {
        title: valueAt(row, 0),
        description: valueAt(row, 1),
        content: valueAt(row, 2),
        position: integerAt(row, 3, index + 1),
        estimatedMinutes: integerAt(row, 4, 5),
      };
      if (!item.title || !item.content) {
        throw rowError("Materi", index, "judul dan isi materi wajib diisi");
      }
      if (
        Array.from(item.title).length > 180 ||
        item.content.length > 50_000 ||
        item.estimatedMinutes < 1 ||
        item.estimatedMinutes > 360 ||
        item.position < 1 ||
        item.position > 1000
      ) {
        throw rowError(
          "Materi",
          index,
          "panjang judul, urutan, atau estimasi baca di luar batas",
        );
      }
      return [item];
    },
  );
  if (materials.length > MAX_WORKBOOK_ROWS) {
    throw new LearningWorkbookParseError(
      `Sheet Materi maksimal berisi ${MAX_WORKBOOK_ROWS} baris data.`,
    );
  }

  const assignments = readRows(workbook, "Tugas", ASSIGNMENT_HEADERS).flatMap(
    (row, index): WorkbookAssignmentRow[] => {
      if (isBlankRow(row)) return [];
      const title = valueAt(row, 0);
      const instructions = valueAt(row, 1);
      if (!title || !instructions) {
        throw rowError("Tugas", index, "judul dan instruksi wajib diisi");
      }
      if (Array.from(title).length > 180 || instructions.length > 20_000) {
        throw rowError("Tugas", index, "panjang judul atau instruksi melebihi batas");
      }

      const dueAt = parseWibDate(valueAt(row, 2));
      if (!dueAt || dueAt <= now) {
        throw rowError("Tugas", index, "tenggat WIB harus valid dan berada di masa depan");
      }
      const maxScore = numberAt(row, 3, 100);
      if (!Number.isFinite(maxScore) || maxScore <= 0 || maxScore > 10_000) {
        throw rowError(
          "Tugas",
          index,
          "skor maksimal harus lebih dari 0 dan tidak lebih dari 10000",
        );
      }

      const rubricText = valueAt(row, 4);
      const rubricJson = rubricText ? normalizeRubric(rubricText, maxScore, index) : null;
      return [{ title, instructions, dueAt, maxScore, rubricJson }];
    },
  );
  if (assignments.length > MAX_WORKBOOK_ROWS) {
    throw new LearningWorkbookParseError(
      `Sheet Tugas maksimal berisi ${MAX_WORKBOOK_ROWS} baris data.`,
    );
  }

  const quizRows = readRows(workbook, "Kuis", QUIZ_HEADERS);
  const quizzes: WorkbookQuizRow[] = [];
  const quizIndexes = new Map<string, number>();
  for (const [index, row] of quizRows.entries()) {
    if (isBlankRow(row)) continue;
    const title = valueAt(row, 0);
    const prompt = valueAt(row, 5);
    if (!title || !prompt) {
      throw rowError("Kuis", index, "judul kuis dan pertanyaan wajib diisi");
    }
    if (Array.from(title).length > 180 || prompt.length > 10_000) {
      throw rowError("Kuis", index, "judul atau pertanyaan melebihi batas");
    }

    const instructions = valueAt(row, 1);
    const maxAttempts = integerAt(row, 2, 3);
    const position = integerAt(row, 3, 1);
    const materialTitle = valueAt(row, 4);
    const key = title.toLocaleLowerCase("id-ID");
    let quizIndex = quizIndexes.get(key);
    if (quizIndex === undefined) {
      if (quizzes.length >= MAX_WORKBOOK_ROWS) {
        throw new LearningWorkbookParseError(
          `Workbook maksimal memuat ${MAX_WORKBOOK_ROWS} kuis.`,
        );
      }
      quizIndex = quizzes.length;
      quizIndexes.set(key, quizIndex);
      quizzes.push({
        title,
        instructions,
        maxAttempts,
        position,
        materialTitle,
        questions: [],
      });
    } else {
      const group = quizzes[quizIndex]!;
      if (
        group.instructions !== instructions ||
        group.maxAttempts !== maxAttempts ||
        group.position !== position ||
        group.materialTitle !== materialTitle
      ) {
        throw rowError(
          "Kuis",
          index,
          "pengaturan harus sama pada semua baris dengan judul kuis yang sama",
        );
      }
    }

    const quiz = quizzes[quizIndex]!;
    if (
      maxAttempts < 1 ||
      maxAttempts > 99 ||
      position < 1 ||
      position > 1000 ||
      quiz.questions.length >= 50
    ) {
      throw rowError(
        "Kuis",
        index,
        "batas kesempatan, urutan, atau jumlah pertanyaan tidak valid",
      );
    }

    const points = numberAt(row, 6, 1);
    if (!Number.isFinite(points) || points <= 0 || points > 1000) {
      throw rowError("Kuis", index, "poin soal harus lebih dari 0 dan maksimal 1000");
    }
    const options = [valueAt(row, 7), valueAt(row, 8), valueAt(row, 9), valueAt(row, 10)];
    const answerKey = valueAt(row, 11).toUpperCase();
    const correctOption = answerKey.length === 1 ? answerKey.charCodeAt(0) - 65 : -1;
    if (correctOption < 0 || correctOption > 3 || !options[correctOption]) {
      throw rowError("Kuis", index, "kunci jawaban harus menunjuk ke pilihan A–D yang terisi");
    }

    const cleanedOptions: string[] = [];
    let cleanedCorrectOption = -1;
    options.forEach((option, optionIndex) => {
      if (!option) return;
      if (option.length > 2000) {
        throw rowError("Kuis", index, "pilihan jawaban melebihi 2000 karakter");
      }
      if (optionIndex === correctOption) cleanedCorrectOption = cleanedOptions.length;
      cleanedOptions.push(option);
    });
    if (cleanedOptions.length < 2) {
      throw rowError("Kuis", index, "sedikitnya dua pilihan jawaban harus diisi");
    }

    quiz.questions.push({
      prompt,
      points,
      options: cleanedOptions,
      correctOption: cleanedCorrectOption,
      explanation: valueAt(row, 12),
    });
  }

  const questionCount = quizzes.reduce((total, quiz) => total + quiz.questions.length, 0);
  if (questionCount > MAX_WORKBOOK_ROWS) {
    throw new LearningWorkbookParseError(
      `Sheet Kuis maksimal berisi ${MAX_WORKBOOK_ROWS} baris pertanyaan.`,
    );
  }
  quizzes.forEach((quiz, index) => {
    if (!quiz.questions.length) {
      throw new LearningWorkbookParseError(`Kuis “${quiz.title}” tidak memiliki pertanyaan.`);
    }
    if (quiz.instructions.length > 2000) {
      throw rowError("Kuis", index, "petunjuk melebihi 2000 karakter");
    }
  });

  if (!materials.length && !assignments.length && questionCount === 0) {
    throw new LearningWorkbookParseError(
      "Workbook belum berisi materi, tugas, atau pertanyaan kuis.",
    );
  }

  return { materials, assignments, quizzes };
}

export async function validateXlsxWorkbookArchive(data: Buffer): Promise<void> {
  if (data.length === 0 || data.length > MAX_WORKBOOK_BYTES) {
    throw new LearningWorkbookParseError("Ukuran workbook maksimal 5 MiB.");
  }
  if (data.length < 4 || data.readUInt32LE(0) !== 0x04034b50) {
    throw new LearningWorkbookParseError("File bukan workbook XLSX yang dapat dibaca.");
  }

  let zip: yauzl.ZipFile;
  try {
    zip = await yauzl.fromBufferPromise(Buffer.from(data), {
      lazyEntries: true,
      autoClose: false,
      validateEntrySizes: true,
      strictFileNames: true,
    });
  } catch {
    throw new LearningWorkbookParseError("Arsip XLSX rusak atau tidak valid.");
  }

  let expandedBytes = 0;
  const entryNames = new Set<string>();
  try {
    if (zip.entryCount > MAX_ZIP_ENTRIES) {
      throw new LearningWorkbookParseError("Workbook memiliki terlalu banyak bagian ZIP.");
    }
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName;
      if (
        !name ||
        name.length > 300 ||
        name.startsWith("/") ||
        name.includes("\\") ||
        name.split("/").includes("..") ||
        entryNames.has(name)
      ) {
        throw new LearningWorkbookParseError(
          "Workbook memiliki nama bagian ZIP yang tidak valid.",
        );
      }
      entryNames.add(name);
      if (
        entry.isEncrypted() ||
        (entry.compressionMethod !== 0 && entry.compressionMethod !== 8)
      ) {
        throw new LearningWorkbookParseError(
          "Workbook menggunakan kompresi atau enkripsi yang tidak didukung.",
        );
      }
      if (
        entry.uncompressedSize > MAX_WORKBOOK_EXPANDED_BYTES ||
        expandedBytes + entry.uncompressedSize > MAX_WORKBOOK_EXPANDED_BYTES
      ) {
        throw new LearningWorkbookParseError("Isi workbook setelah diekstrak melebihi 24 MiB.");
      }
      if (
        /^xl\/(?:externalLinks|embeddings|activeX|queryTables|pivotCache)\//i.test(name) ||
        /(?:^|\/)vbaProject\.bin$/i.test(name)
      ) {
        throw new LearningWorkbookParseError(
          "Workbook dengan macro atau referensi eksternal tidak didukung.",
        );
      }

      const stream = await zip.openReadStreamPromise(entry);
      for await (const chunk of stream) {
        expandedBytes += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk);
        if (expandedBytes > MAX_WORKBOOK_EXPANDED_BYTES) {
          stream.destroy();
          throw new LearningWorkbookParseError(
            "Isi workbook setelah diekstrak melebihi 24 MiB.",
          );
        }
      }
    }
  } catch (error) {
    if (error instanceof LearningWorkbookParseError) throw error;
    throw new LearningWorkbookParseError("Arsip XLSX rusak atau tidak valid.");
  } finally {
    zip.close();
  }

  if (
    !entryNames.has("[Content_Types].xml") ||
    !entryNames.has("xl/workbook.xml") ||
    ![...entryNames].some((name) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
  ) {
    throw new LearningWorkbookParseError("File bukan workbook XLSX yang dapat dibaca.");
  }
}

function readRows(
  workbook: ExcelJS.Workbook,
  sheetName: string,
  headers: string[],
): string[][] {
  const worksheet = workbook.getWorksheet(sheetName);
  if (!worksheet) {
    throw new LearningWorkbookParseError(`Sheet ${sheetName} tidak memiliki header template.`);
  }
  if (worksheet.rowCount > MAX_WORKBOOK_ROWS + 3) {
    throw new LearningWorkbookParseError(
      `Sheet ${sheetName} maksimal memiliki ${MAX_WORKBOOK_ROWS} baris data.`,
    );
  }
  if (worksheet.rowCount < 3) {
    throw new LearningWorkbookParseError(`Header sheet ${sheetName} tidak sesuai template.`);
  }

  const headerRow = worksheet.getRow(3);
  for (let index = 0; index < headers.length; index += 1) {
    if (cellText(headerRow.getCell(index + 1), sheetName, 3) !== headers[index]) {
      throw new LearningWorkbookParseError(
        `Header kolom ${index + 1} pada sheet ${sheetName} tidak sesuai template.`,
      );
    }
  }
  for (let column = headers.length + 1; column <= headerRow.cellCount; column += 1) {
    if (cellText(headerRow.getCell(column), sheetName, 3)) {
      throw new LearningWorkbookParseError(
        `Sheet ${sheetName} memiliki kolom header tambahan.`,
      );
    }
  }

  const rows: string[][] = [];
  for (let rowNumber = 4; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const worksheetRow = worksheet.getRow(rowNumber);
    const values: string[] = [];
    for (
      let column = 1;
      column <= Math.max(headers.length, worksheetRow.cellCount);
      column += 1
    ) {
      const text = cellText(worksheetRow.getCell(column), sheetName, rowNumber);
      if (column > headers.length && text) {
        throw new LearningWorkbookParseError(
          `Sheet ${sheetName} baris ${rowNumber} memiliki kolom di luar template.`,
        );
      }
      if (column <= headers.length) values[column - 1] = text;
    }
    rows.push(values);
  }
  return rows;
}

function cellText(cell: ExcelJS.Cell, sheet: string, row: number): string {
  const value = cell.value;
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    throw new LearningWorkbookParseError(
      `Sheet ${sheet} baris ${row} memuat formula atau tipe sel yang tidak didukung.`,
    );
  }
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    throw new LearningWorkbookParseError(
      `Sheet ${sheet} baris ${row} memiliki nilai sel yang tidak valid.`,
    );
  }
  return String(value).trim();
}

function normalizeRubric(text: string, maxScore: number, rowIndex: number): string {
  let rubric: WorkbookRubricCriterion[];
  try {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error("Rubrik harus berupa array.");
    rubric = parsed as WorkbookRubricCriterion[];
  } catch {
    throw rowError("Tugas", rowIndex, "format rubrik JSON tidak valid");
  }
  if (!isValidRubric(rubric, maxScore)) {
    throw rowError("Tugas", rowIndex, "format rubrik JSON atau jumlah poin rubrik tidak valid");
  }
  return JSON.stringify(rubric);
}

function isValidRubric(criteria: WorkbookRubricCriterion[], maxScore: number): boolean {
  if (criteria.length === 0 || criteria.length > 12) return false;
  const ids = new Set<string>();
  let total = 0;
  for (const criterion of criteria) {
    if (
      !criterion ||
      typeof criterion.id !== "string" ||
      !criterion.id.trim() ||
      typeof criterion.title !== "string" ||
      !criterion.title.trim() ||
      typeof criterion.description !== "string" ||
      typeof criterion.max_score !== "number" ||
      !Number.isFinite(criterion.max_score) ||
      criterion.max_score <= 0 ||
      criterion.max_score > maxScore ||
      ids.has(criterion.id)
    ) {
      return false;
    }
    ids.add(criterion.id);
    total += criterion.max_score;
  }
  return Math.abs(total - maxScore) <= 0.01;
}

function parseWibDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (
    year < 1000 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59
  ) {
    return null;
  }
  const instant = new Date(0);
  instant.setUTCFullYear(year, month - 1, day);
  instant.setUTCHours(hour - 7, minute, 0, 0);
  const wib = new Date(instant.getTime() + WIB_OFFSET_MS);
  if (
    wib.getUTCFullYear() !== year ||
    wib.getUTCMonth() !== month - 1 ||
    wib.getUTCDate() !== day ||
    wib.getUTCHours() !== hour ||
    wib.getUTCMinutes() !== minute
  ) {
    return null;
  }
  return instant;
}

function integerAt(row: string[], index: number, fallback: number): number {
  const raw = valueAt(row, index);
  if (!raw) return fallback;
  if (!/^\d+$/.test(raw)) return 0;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : 0;
}

function numberAt(row: string[], index: number, fallback: number): number {
  const raw = valueAt(row, index);
  if (!raw) return fallback;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)) return Number.NaN;
  return Number(raw);
}

function valueAt(row: string[], index: number): string {
  return (row[index] ?? "").trim();
}

function isBlankRow(row: string[]): boolean {
  return row.every((value) => !value.trim());
}

function rowError(
  sheet: string,
  zeroBasedDataIndex: number,
  message: string,
): LearningWorkbookParseError {
  return new LearningWorkbookParseError(
    `${sheet} baris ${zeroBasedDataIndex + 4}: ${message}.`,
  );
}
