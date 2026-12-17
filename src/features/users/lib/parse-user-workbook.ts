import ExcelJS from "exceljs";

import { createUserSchema } from "@/features/users/schemas/user-schemas";
import type { CreateUserInput } from "@/features/users/schemas/user-schemas";
import {
  IMPORTABLE_USER_ROLES,
  MAX_USER_IMPORT_ROWS,
  USER_IMPORT_EXAMPLE_ROW,
  USER_IMPORT_HEADERS,
} from "@/features/users/lib/user-workbook-constants";
import { validateXlsxWorkbookArchive } from "@/features/learning-workbooks/lib/parse-learning-workbook";

export type ParsedUserWorkbookRow = {
  row_number: number;
  input: CreateUserInput;
};

export class UserWorkbookParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserWorkbookParseError";
  }
}

export async function parseUserWorkbook(data: Buffer): Promise<ParsedUserWorkbookRow[]> {
  try {
    await validateXlsxWorkbookArchive(data);
  } catch (error) {
    throw new UserWorkbookParseError(
      error instanceof Error ? error.message : "Workbook XLSX tidak dapat dibaca.",
    );
  }

  let workbook: ExcelJS.Workbook;
  try {
    workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(
      Buffer.from(data) as unknown as Parameters<typeof workbook.xlsx.load>[0],
    );
  } catch {
    throw new UserWorkbookParseError("File bukan workbook XLSX yang dapat dibaca.");
  }

  if (workbook.worksheets.length !== 1 || workbook.worksheets[0]?.name !== "Pengguna") {
    throw new UserWorkbookParseError(
      "Gunakan satu sheet bernama Pengguna dari template Yuupz.",
    );
  }
  const sheet = workbook.getWorksheet("Pengguna");
  if (!sheet || sheet.rowCount < 3) {
    throw new UserWorkbookParseError("Header template Pengguna tidak ditemukan pada baris 3.");
  }

  const header = sheet.getRow(3);
  for (let column = 1; column <= USER_IMPORT_HEADERS.length; column += 1) {
    if (readCell(header.getCell(column), 3, column) !== USER_IMPORT_HEADERS[column - 1]) {
      throw new UserWorkbookParseError(
        `Header kolom ${column} baris 3 tidak sesuai template Yuupz.`,
      );
    }
  }
  for (let column = USER_IMPORT_HEADERS.length + 1; column <= header.cellCount; column += 1) {
    if (readCell(header.getCell(column), 3, column)) {
      throw new UserWorkbookParseError("Sheet Pengguna memiliki kolom header tambahan.");
    }
  }
  if (sheet.rowCount > MAX_USER_IMPORT_ROWS + 4) {
    throw new UserWorkbookParseError(
      `Workbook maksimal berisi ${MAX_USER_IMPORT_ROWS} baris akun.`,
    );
  }

  const rows: ParsedUserWorkbookRow[] = [];
  const issues: string[] = [];
  const firstRowByIdentifier = new Map<string, number>();
  let dataRowCount = 0;

  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const values: string[] = [];
    let hasValue = false;
    for (
      let column = 1;
      column <= Math.max(USER_IMPORT_HEADERS.length, row.cellCount);
      column += 1
    ) {
      const cell = row.getCell(column);
      if (column > USER_IMPORT_HEADERS.length) {
        const extra = readCell(cell, rowNumber, column);
        if (extra) issues.push(`Baris ${rowNumber}: kolom tambahan tidak didukung.`);
        continue;
      }
      if (
        column === 1 &&
        cell.value !== null &&
        cell.value !== undefined &&
        typeof cell.value !== "string"
      ) {
        issues.push(
          `Baris ${rowNumber}: Identitas harus berupa teks agar nol di depan tetap tersimpan.`,
        );
        values[column - 1] = "";
        hasValue = true;
        continue;
      }
      const text = readCell(cell, rowNumber, column);
      values[column - 1] = text;
      hasValue ||= Boolean(text);
    }
    if (!hasValue) continue;

    if (
      values.length >= USER_IMPORT_EXAMPLE_ROW.length &&
      USER_IMPORT_EXAMPLE_ROW.every((exampleValue, index) => values[index] === exampleValue)
    ) {
      continue;
    }
    dataRowCount += 1;
    if (dataRowCount > MAX_USER_IMPORT_ROWS) {
      issues.push(`Workbook maksimal berisi ${MAX_USER_IMPORT_ROWS} baris akun.`);
      continue;
    }

    const roleLabel = values[2] ?? "";
    const role = Object.entries(IMPORTABLE_USER_ROLES).find(
      ([, label]) => label === roleLabel,
    )?.[0];
    const rawInput = {
      identifier: values[0] ?? "",
      full_name: values[1] ?? "",
      role: role ?? roleLabel,
      temporary_password: values[3] ?? "",
    };
    const parsed = createUserSchema.safeParse(rawInput);
    if (!parsed.success) {
      issues.push(
        `Baris ${rowNumber}: ${parsed.error.issues[0]?.message ?? "Data akun tidak valid."}`,
      );
      continue;
    }

    const identifierKey = parsed.data.identifier.toLocaleLowerCase("id-ID");
    const firstRow = firstRowByIdentifier.get(identifierKey);
    if (firstRow !== undefined) {
      issues.push(`Baris ${rowNumber}: identitas sama dengan baris ${firstRow}.`);
      continue;
    }
    firstRowByIdentifier.set(identifierKey, rowNumber);
    rows.push({ row_number: rowNumber, input: parsed.data });
  }

  if (!rows.length && !issues.length) {
    issues.push("Isi setidaknya satu akun pada sheet Pengguna.");
  }
  if (issues.length) throw new UserWorkbookParseError(issues.join("\n"));
  return rows;
}

function readCell(cell: ExcelJS.Cell, rowNumber: number, column: number): string {
  const value = cell.value;
  if (value === null || value === undefined) return "";
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    throw new UserWorkbookParseError(
      `Baris ${rowNumber}, kolom ${column}: formula atau tipe sel ini tidak didukung.`,
    );
  }
  return String(value).trim();
}
