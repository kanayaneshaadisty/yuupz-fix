import ExcelJS from "exceljs";

import type { Role } from "@/domain/identity/roles";
import type { UserStatus } from "@/features/users/types/user";
import {
  IMPORTABLE_USER_ROLES,
  USER_EXPORT_HEADERS,
  USER_IMPORT_EXAMPLE_ROW,
  USER_IMPORT_HEADERS,
  USER_TEMPLATE_ROWS,
} from "@/features/users/lib/user-workbook-constants";
import {
  setWorkbookAutoFilterRange,
  styleWorkbookBody,
  styleWorkbookHeader,
  styleWorkbookMeta,
  styleWorkbookTitle,
} from "@/lib/excel-workbook-format";

export type UserWorkbookExportRow = {
  identifier: string;
  full_name: string;
  role: Role;
  status: UserStatus;
  created_at: Date;
};

export async function buildUserImportTemplate(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Yuupz LMS";
  workbook.subject = "Template impor akun sekolah";
  workbook.title = "Template impor pengguna Yuupz LMS";

  const sheet = workbook.addWorksheet("Pengguna");
  sheet.addRow(["YUUPZ LMS | IMPOR PENGGUNA"]);
  sheet.mergeCells("A1:D1");
  sheet.addRow([
    "Baris 4 contoh dan dilewati saat impor. Isi identitas sebagai teks, pilih peran dari daftar, dan gunakan kata sandi minimal 8 karakter.",
  ]);
  sheet.mergeCells("A2:D2");
  sheet.addRow([...USER_IMPORT_HEADERS]);
  sheet.addRow([...USER_IMPORT_EXAMPLE_ROW]);
  for (let index = 0; index < USER_TEMPLATE_ROWS; index += 1) {
    sheet.addRow(["", "", "", ""]);
  }

  sheet.columns = [{ width: 24 }, { width: 34 }, { width: 24 }, { width: 30 }];
  sheet.getRow(1).height = 32;
  sheet.getRow(2).height = 36;
  sheet.getRow(3).height = 28;
  styleWorkbookTitle(sheet.getRow(1));
  styleWorkbookMeta(sheet.getRow(2));
  styleWorkbookHeader(sheet.getRow(3));
  for (let rowNumber = 4; rowNumber <= USER_TEMPLATE_ROWS + 4; rowNumber += 1) {
    styleWorkbookBody(sheet.getRow(rowNumber), rowNumber % 2 === 0);
  }

  for (let rowNumber = 4; rowNumber <= USER_TEMPLATE_ROWS + 4; rowNumber += 1) {
    sheet.getCell(rowNumber, 1).numFmt = "@";
    sheet.getCell(rowNumber, 4).numFmt = "@";
  }
  const roleValidation = {
    type: "list" as const,
    allowBlank: true,
    formulae: [`"${Object.values(IMPORTABLE_USER_ROLES).join(",")}"`],
    showErrorMessage: true,
    errorTitle: "Peran tidak dikenal",
    error: "Pilih salah satu peran dari daftar.",
  };
  for (let rowNumber = 4; rowNumber <= USER_TEMPLATE_ROWS + 4; rowNumber += 1) {
    sheet.getCell(rowNumber, 3).dataValidation = { ...roleValidation };
  }
  sheet.views = [{ state: "frozen", ySplit: 3, activeCell: "A4" }];
  setWorkbookAutoFilterRange(sheet, 3, USER_IMPORT_HEADERS.length, USER_TEMPLATE_ROWS + 4);

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function buildUserDirectoryWorkbook(
  rows: UserWorkbookExportRow[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Yuupz LMS";
  workbook.subject = "Daftar akun sekolah yang dapat dikelola";
  workbook.title = "Daftar pengguna Yuupz LMS";

  const sheet = workbook.addWorksheet("Pengguna");
  sheet.addRow(["YUUPZ LMS | DAFTAR PENGGUNA"]);
  sheet.mergeCells("A1:E1");
  sheet.addRow([
    "Daftar akun sesuai filter dan cakupan Admin. Ekspor ini tidak memuat kata sandi atau hash.",
  ]);
  sheet.mergeCells("A2:E2");
  sheet.addRow([...USER_EXPORT_HEADERS]);
  sheet.addRows(
    rows.map((user) => [
      user.full_name,
      user.identifier,
      IMPORTABLE_USER_ROLES[user.role as keyof typeof IMPORTABLE_USER_ROLES] ?? "Admin",
      user.status === "active" ? "Aktif" : "Nonaktif",
      user.created_at,
    ]),
  );

  sheet.columns = [{ width: 34 }, { width: 24 }, { width: 24 }, { width: 18 }, { width: 18 }];
  sheet.getRow(1).height = 32;
  sheet.getRow(2).height = 30;
  sheet.getRow(3).height = 28;
  styleWorkbookTitle(sheet.getRow(1));
  styleWorkbookMeta(sheet.getRow(2));
  styleWorkbookHeader(sheet.getRow(3));
  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    styleWorkbookBody(sheet.getRow(rowNumber), rowNumber % 2 === 0);
  }
  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    sheet.getCell(rowNumber, 2).numFmt = "@";
    sheet.getCell(rowNumber, 5).numFmt = "dd mmm yyyy";
  }
  sheet.views = [{ state: "frozen", ySplit: 3, activeCell: "A4" }];
  setWorkbookAutoFilterRange(sheet, 3, USER_EXPORT_HEADERS.length);

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
