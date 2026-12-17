import type ExcelJS from "exceljs";

export function styleWorkbookTitle(row: ExcelJS.Row): void {
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { name: "Aptos Display", size: 16, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B4FCA" } };
    cell.alignment = { vertical: "middle", wrapText: true };
  });
}

export function styleWorkbookMeta(row: ExcelJS.Row): void {
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { name: "Aptos", size: 10, color: { argb: "FF243D70" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE9EFFF" } };
    cell.alignment = { vertical: "middle", wrapText: true };
  });
}

export function styleWorkbookHeader(row: ExcelJS.Row): void {
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { name: "Aptos", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1A2D50" } };
    cell.alignment = { vertical: "middle", wrapText: true };
  });
}

export function styleWorkbookBody(row: ExcelJS.Row, alternate: boolean): void {
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { name: "Aptos", size: 10, color: { argb: "FF23323A" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: alternate ? "FFF4F7FF" : "FFFFFFFF" },
    };
    cell.alignment = { vertical: "top", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: "FFDDE5F2" } } };
  });
}

export function setWorkbookAutoFilterRange(
  worksheet: ExcelJS.Worksheet,
  headerRow: number,
  columnCount: number,
  lastRow = worksheet.rowCount,
): void {
  if (columnCount < 1) return;
  worksheet.autoFilter = {
    from: { row: headerRow, column: 1 },
    to: { row: Math.max(headerRow, lastRow), column: columnCount },
  };
}
