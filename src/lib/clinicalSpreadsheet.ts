import { formatBDT, getInclusiveEndDateFromExclusiveUTC } from "./timezone";

/**
 * Non-mutating chronological sort (oldest date first, newest date last).
 * Records with missing/invalid dates sort to the end; same-timestamp rows
 * break ties deterministically in ascending order.
 */
export function sortOldestFirst<T>(
  items: readonly T[],
  getDate: (item: T) => string | Date | null | undefined,
  getTieBreaker?: (item: T) => string | number | null | undefined,
): T[] {
  const toTimestamp = (value: string | Date | null | undefined): number => {
    if (!value) return Number.POSITIVE_INFINITY;
    const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
    return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
  };

  return [...items].sort((a, b) => {
    const diff = toTimestamp(getDate(a)) - toTimestamp(getDate(b));
    if (diff !== 0) return diff;
    if (!getTieBreaker) return 0;
    const ta = getTieBreaker(a) ?? "";
    const tb = getTieBreaker(b) ?? "";
    if (typeof ta === "number" && typeof tb === "number") return ta - tb;
    return String(ta).localeCompare(String(tb), undefined, { numeric: true });
  });
}

export interface ClinicalReportScope {
  startDate?: string;
  endDate?: string;
  search?: string;
  status?: string;
  testNames?: readonly string[];
  orderedById?: number;
  doneById?: number;
  hasDue?: boolean;
  hasDiscount?: boolean;
}

interface ClinicalColumn {
  label: string;
  width: number;
  format?: "date" | "datetime" | "amount";
}

type ClinicalCell = string | number;
interface ClinicalSpreadsheet {
  sheetName: string;
  fileName: string;
  columns: readonly ClinicalColumn[];
  rows: readonly ClinicalCell[][];
}

function csvText(value: string): string {
  // CSV has no cell types. Keep formula-like text inert even after leading whitespace.
  const literal = /^[\r\n\t]|^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(value) ? `'${value}` : value;
  return `"${literal.replace(/"/g, '""')}"`;
}

function serializeClinicalCSV(report: ClinicalSpreadsheet): string {
  return [
    report.columns.map(({ label }) => label).join(","),
    ...report.rows.map((row) => row.map((value) =>
      typeof value === "number" ? String(value) : csvText(value),
    ).join(",")),
  ].join("\r\n");
}

export function clinicalDateRange(scope: ClinicalReportScope): string {
  const from = scope.startDate ? formatBDT(scope.startDate, "dd MMM yyyy") : null;
  const to = scope.endDate
    ? formatBDT(getInclusiveEndDateFromExclusiveUTC(scope.endDate), "dd MMM yyyy")
    : null;
  if (from && to) return from === to ? from : `${from} to ${to}`;
  if (from) return `From ${from}`;
  if (to) return `Through ${to}`;
  return "All dates";
}

const numberFormats = {
  date: "yyyy-mm-dd",
  datetime: "yyyy-mm-dd hh:mm:ss",
  amount: "#,##0.00",
};

async function buildClinicalWorkbook(report: ClinicalSpreadsheet, scope: ClinicalReportScope) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(report.sheetName, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = report.columns.map(({ width, format }) => ({
    width,
    style: { numFmt: format ? numberFormats[format] : "@" },
  }));
  const header = sheet.addRow(report.columns.map(({ label }) => label));
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: report.columns.length } };

  for (const row of report.rows) {
    sheet.addRow(row.map((value, index) => {
      const format = report.columns[index]?.format;
      if (typeof value === "string" && value && (format === "date" || format === "datetime")) {
        // Excel has no timezone. The calendar text is already in Bangladesh time.
        const calendarTime = format === "date" ? `${value}T00:00:00` : value.replace(" ", "T");
        const excelDate = new Date(`${calendarTime}Z`);
        if (!Number.isNaN(excelDate.getTime())) return excelDate;
      }
      // Plain JS strings become Excel text cells, including formulas, IDs and phones.
      return value;
    }));
  }

  const details = workbook.addWorksheet("Report details");
  details.columns = [{ width: 30 }, { width: 68 }];
  details.addRow(["Report", report.sheetName]).font = { bold: true };
  details.addRow(["Test date (Bangladesh)", clinicalDateRange(scope)]);
  details.addRow(["Records", report.rows.length]);
  details.addRow(["Amounts", "BDT"]);
  if (scope.search) details.addRow(["Search", "Applied"]);
  if (scope.status && scope.status !== "All") details.addRow(["Status", scope.status]);
  if (scope.testNames?.length) details.addRow(["Tests", scope.testNames.join(", ")]);
  if (scope.orderedById) details.addRow(["Ordering doctor ID", scope.orderedById]);
  if (scope.doneById) details.addRow(["Performing staff ID", scope.doneById]);
  if (scope.hasDue !== undefined) details.addRow(["Has due balance", scope.hasDue ? "Yes" : "No"]);
  if (scope.hasDiscount !== undefined) details.addRow(["Has discount", scope.hasDiscount ? "Yes" : "No"]);
  details.getColumn(2).alignment = { wrapText: true, vertical: "top" };
  return workbook;
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
}

export function downloadClinicalCSV(report: ClinicalSpreadsheet) {
  download(new Blob([serializeClinicalCSV(report)], { type: "text/csv;charset=utf-8;" }), `${report.fileName}.csv`);
}

export async function downloadClinicalExcel(report: ClinicalSpreadsheet, scope: ClinicalReportScope) {
  const workbook = await buildClinicalWorkbook(report, scope);
  const buffer = await workbook.xlsx.writeBuffer();
  download(new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  }), `${report.fileName}.xlsx`);
}
