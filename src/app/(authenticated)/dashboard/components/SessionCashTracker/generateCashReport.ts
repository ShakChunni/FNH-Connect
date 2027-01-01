import { money } from "@/lib/pdf/receipt";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { departmentSection, finishCashReport, startCashReport } from "./cashReportSections";
import type { SessionCashReportData } from "./types";

const formatTime = (date: string) => formatBDT(date, "h:mm a");

/** Totals, shifts and departments on as little paper as possible. */
export function generateSessionCashReport(data: SessionCashReportData, preview?: PrintPreview) {
  return printPdf(
    data.brand === "hsi" ? "HSI cash report" : "Cash report",
    () => buildSessionCashReport(data),
    preview,
  );
}

async function buildSessionCashReport(data: SessionCashReportData) {
  const report = await startCashReport(data, "CASH COLLECTION REPORT");

  const shifts = data.shifts ?? [];
  if (shifts.length > 0) {
    const withStaff = shifts.some((shift) => shift.staffName);
    report.table("Shift Breakdown (BDT)", {
      head: [
        [
          "Shift",
          ...(withStaff ? ["Staff"] : []),
          "Status",
          "Date",
          "Time",
          "Txns",
          "Collected",
          "Net",
        ],
      ],
      body: shifts.map((shift, index) => [
        shifts.length > 1 ? `#${shifts.length - index}` : "Shift",
        ...(withStaff ? [shift.staffName ?? ""] : []),
        shift.isActive ? "Active" : "Closed",
        formatBDT(shift.startTime, "MMM dd"),
        `${formatTime(shift.startTime)} - ${shift.endTime ? formatTime(shift.endTime) : "now"}`,
        shift.transactionCount,
        money(shift.totalCollected),
        money(shift.totalCollected - shift.totalRefunded),
      ]),
      bold: [withStaff ? 1 : 0],
    });
  }

  departmentSection(report, data);
  return finishCashReport(report, data);
}
