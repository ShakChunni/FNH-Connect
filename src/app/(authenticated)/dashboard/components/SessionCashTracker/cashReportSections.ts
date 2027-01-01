import { money } from "@/lib/pdf/receipt";
import { PdfReport, sumOf } from "@/lib/pdf/report";
import type { SessionCashReportData } from "./types";

/** The opening of both cash reports: who, when, and the totals. */
export async function startCashReport(data: SessionCashReportData, defaultTitle: string) {
  const range =
    data.startDate === data.endDate ? data.startDate : `${data.startDate} - ${data.endDate}`;
  const report = await PdfReport.start({
    brand: data.brand ?? "fnh",
    title: data.reportTitle || defaultTitle,
    details: [range, `Generated ${data.generatedAt}`],
    paper: "a5",
    orientation: "landscape",
  });
  report.fields([
    { label: "Staff", value: data.staffName },
    { label: "Dept", value: data.departmentFilter },
    { label: "Period", value: data.periodLabel },
  ]);

  const splitsAdmissions = data.departmentBreakdown.some((row) => row.discharge !== undefined);
  report.stats([
    { label: "Total Collected", value: `BDT ${money(data.totalCollected)}` },
    { label: "Total Refunded", value: `BDT ${money(data.totalRefunded)}` },
    { label: "Net Cash", value: `BDT ${money(data.netCash)}` },
    { label: "Transactions", value: data.transactionCount },
    ...(splitsAdmissions
      ? [
          { label: "Patients Admitted", value: data.admittedPatientCount ?? 0 },
          {
            label: "Admission Fees",
            value: `BDT ${money(sumOf(data.departmentBreakdown, (row) => row.admissionFees))}`,
          },
          {
            label: "Discharge",
            value: `BDT ${money(sumOf(data.departmentBreakdown, (row) => row.discharge))}`,
          },
        ]
      : []),
    ...(data.transactedPatientCount === undefined
      ? []
      : [{ label: "Patients Who Paid", value: data.transactedPatientCount }]),
  ]);
  return report;
}

/** Patients admitted and money collected, department by department. */
export function departmentSection(report: PdfReport, data: SessionCashReportData) {
  const rows = data.departmentBreakdown;
  if (rows.length === 0) return;

  if (!rows.some((row) => row.discharge !== undefined)) {
    report.table("Department Summary (BDT)", {
      head: [["#", "Department", "Txns", "Amount"]],
      body: rows.map((row, index) => [
        index + 1,
        row.departmentName,
        row.transactionCount,
        money(row.totalCollected),
      ]),
      foot: [["", "TOTAL", data.transactionCount, money(data.totalCollected)]],
    });
    return;
  }

  report.table("Department Summary (BDT, before refunds)", {
    head: [
      ["#", "Department", "Patients Admitted", "Txns", "Admission Fees", "Discharge", "Collected"],
    ],
    body: rows.map((row, index) => [
      index + 1,
      row.departmentName,
      row.admittedPatientCount ?? 0,
      row.transactionCount,
      money(row.admissionFees),
      money(row.discharge),
      money(row.totalCollected),
    ]),
    foot: [
      [
        "",
        "TOTAL",
        data.admittedPatientCount ?? 0,
        data.transactionCount,
        money(sumOf(rows, (row) => row.admissionFees)),
        money(sumOf(rows, (row) => row.discharge)),
        money(data.totalCollected),
      ],
    ],
  });
}

export const finishCashReport = (report: PdfReport, data: SessionCashReportData) =>
  report.finish(
    `${data.brand === "hsi" ? "HSI Center" : "Feroza Nursing Home"} - Cash Report  |  ${data.staffName}`,
    true,
  );
