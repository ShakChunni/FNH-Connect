import { money } from "@/lib/pdf/receipt";
import { groupRows, percent, PdfReport, reportPeriodLabel, sideBySide, sumOf } from "@/lib/pdf/report";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { InfertilityPatientData } from "../types";

interface InfertilityPatientReportPeriod {
  dateRange?: string;
  startDate?: Date | null;
  endDate?: Date | null;
}

const whole = (value: number): string => money(Math.round(value));
const caseNumber = (patient: InfertilityPatientData) => patient.caseNumber || `INF-${patient.id}`;

export function generateInfertilitySummaryReport(
  patients: InfertilityPatientData[],
  staffName: string,
  detailed = false,
  period?: InfertilityPatientReportPeriod,
  preview?: PrintPreview,
) {
  return printPdf("HSI patient report", () => buildInfertilitySummaryReport(patients, staffName, detailed, period), preview);
}

async function buildInfertilitySummaryReport(
  patients: InfertilityPatientData[],
  staffName: string,
  detailed = false,
  period?: InfertilityPatientReportPeriod,
) {
  const title = detailed ? "Detailed HSI Patient Report" : "HSI Patient Summary Report";
  const report = await PdfReport.start({
    brand: "hsi",
    title,
    // Presets are only shown once they have been turned into real dates.
    details: [
      period?.startDate && period.endDate ? reportPeriodLabel(period) : "All Time",
      `By ${staffName}`,
    ],
  });

  const rows = patients.map((patient) => ({
    patient,
    finance: patient.financialSummary ?? {
      investigationCount: patient.testCount ?? 0,
      grossAmount: 0,
      discountAmount: 0,
      netAmount: 0,
      paidAmount: 0,
      dueAmount: 0,
    },
  }));
  const net = sumOf(rows, (row) => row.finance.netAmount);
  const gross = sumOf(rows, (row) => row.finance.grossAmount);
  const discount = sumOf(rows, (row) => row.finance.discountAmount);
  const paid = sumOf(rows, (row) => row.finance.paidAmount);
  const due = sumOf(rows, (row) => row.finance.dueAmount);
  const investigations = sumOf(rows, (row) => row.finance.investigationCount);
  const withStatus = (status: string) => patients.filter((patient) => patient.status === status).length;

  report.stats([
    { label: "Total Patients", value: patients.length },
    { label: "Active", value: withStatus("Active") },
    { label: "Completed", value: withStatus("Completed") },
    { label: "Investigations", value: investigations },
    { label: "Gross Charges", value: `BDT ${whole(gross)}` },
    { label: "Discount", value: `- BDT ${whole(discount)}` },
    { label: "Net Revenue", value: `BDT ${whole(net)}` },
    { label: "Collection Rate", value: percent(Math.min(paid, net), net) },
    { label: "Amount Collected", value: `BDT ${whole(paid)}` },
    { label: "Amount Due", value: `BDT ${whole(due)}` },
  ]);

  report.table("Status Breakdown", {
    head: [["Status", "Patients", "Percentage"]],
    body: groupRows(patients, (patient) => patient.status || "Active").map(([status, group]) => [
      status,
      group.length,
      percent(group.length, patients.length),
    ]),
    tableWidth: 95,
  });

  const tests = groupRows(
    patients.flatMap((patient) => patient.testBreakdown ?? []),
    (test) => test.name,
  )
    .map(([name, uses]) => ({ name, count: sumOf(uses, (use) => use.count) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  if (tests.length > 0) {
    report.table(
      "Individual Tests Breakdown",
      sideBySide(
        ["Investigation Name", "Times"],
        tests.map((test) => [test.name, test.count]),
        ["TOTAL", sumOf(tests, (test) => test.count)],
      ),
    );
  }

  report.table("Patient Financial Records (BDT)", {
    wide: true,
    head: [["#", "Case #", "Patient", "Tests", "Gross", "Discount", "Net", "Paid", "Due", "Status"]],
    body: rows.map(({ patient, finance }, index) => [
      index + 1,
      caseNumber(patient),
      patient.patientFullName || "N/A",
      finance.investigationCount,
      whole(finance.grossAmount),
      whole(finance.discountAmount),
      whole(finance.netAmount),
      whole(finance.paidAmount),
      whole(finance.dueAmount),
      patient.status || "Active",
    ]),
    foot: [
      [
        { content: "TOTAL", colSpan: 3 },
        investigations,
        whole(gross),
        whole(discount),
        whole(net),
        whole(paid),
        whole(due),
        "",
      ],
    ],
    bold: [2],
  });

  if (detailed) {
    report.table("Detailed Patient Records", {
      wide: true,
      head: [
        ["#", "Case #", "Patient", "Age", "Spouse", "Sp. Age", "Type", "Years", "Phone", "Created"],
      ],
      body: patients.map((patient, index) => [
        index + 1,
        caseNumber(patient),
        patient.patientFullName || "N/A",
        patient.patientAge?.toString() || "N/A",
        patient.husbandName || "N/A",
        patient.husbandAge?.toString() || "N/A",
        patient.infertilityType || "N/A",
        patient.yearsTrying?.toString() || "N/A",
        patient.mobileNumber || "N/A",
        patient.createdAt ? formatBDT(patient.createdAt, "dd/MM/yy") : "N/A",
      ]),
      bold: [2],
    });
  }

  return report.finish(`HSI Center - ${title}`, true);
}
