import { money } from "@/lib/pdf/receipt";
import { groupRows, percent, PdfReport, reportPeriodLabel, sideBySide, sumOf } from "@/lib/pdf/report";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { PATHOLOGY_TESTS } from "../../pathology/constants/pathologyTests";
import { InfertilityTestData } from "../types";

const getCalculatedDueAmount = (item: InfertilityTestData): number =>
  Math.max(0, Number(item.grandTotal) - Number(item.paidAmount));

const getSubjectAgeLabel = (item: InfertilityTestData): string => {
  const age = item.subjectType === "PATIENT" ? item.patientAge : item.guardianAge;
  return age == null ? "N/A" : `${age}Y`;
};

export function generateInfertilityInvestigationReport(
  data: InfertilityTestData[],
  type: "summary" | "detailed",
  filters?: { startDate?: Date | null; endDate?: Date | null; dateRange?: string },
  printedBy: string = "Staff",
  preview?: PrintPreview,
) {
  return printPdf("HSI investigation report", () => buildInfertilityInvestigationReport(data, type, filters, printedBy), preview);
}

async function buildInfertilityInvestigationReport(
  data: InfertilityTestData[],
  type: "summary" | "detailed",
  filters?: { startDate?: Date | null; endDate?: Date | null; dateRange?: string },
  printedBy: string = "Staff",
) {
  const title = type === "summary" ? "Investigation Summary" : "Detailed Investigation Report";
  const report = await PdfReport.start({
    brand: "hsi",
    title,
    details: [reportPeriodLabel(filters), `${data.length} record(s)`],
  });

  const completed = data.filter((row) => row.isCompleted).length;
  const revenue = sumOf(data, (row) => row.grandTotal);
  const collected = sumOf(data, (row) => row.paidAmount);
  const due = sumOf(data, getCalculatedDueAmount);

  report.stats([
    { label: "Total Records", value: data.length },
    { label: "Completed", value: completed },
    { label: "Pending", value: data.length - completed },
    { label: "Completion", value: percent(completed, data.length) },
    { label: "Gross Charges", value: `BDT ${money(sumOf(data, (row) => row.testCharge))}` },
    { label: "Discount", value: `- BDT ${money(sumOf(data, (row) => row.discountAmount))}` },
    { label: "Net Revenue", value: `BDT ${money(revenue)}` },
    { label: "Collection %", value: percent(collected, revenue) },
    { label: "Total Collected", value: `BDT ${money(collected)}` },
    { label: "Total Due", value: `BDT ${money(due)}` },
  ]);

  const tests = groupRows(
    data.flatMap((row) => row.selectedTests),
    (name) => name,
  )
    .map(([name, uses]) => {
      const test = PATHOLOGY_TESTS.find((item) => item.name === name || item.code === name);
      return { name: test?.name ?? name, count: uses.length, charge: (test?.price ?? 0) * uses.length };
    })
    .sort((a, b) => b.count - a.count);
  report.table(
    "Investigations Breakdown (estimated charges)",
    sideBySide(
      ["Investigation Name", "Count", "Charge (BDT)"],
      tests.map((test) => [test.name, test.count, money(test.charge)]),
      ["TOTAL", sumOf(tests, (test) => test.count), money(sumOf(tests, (test) => test.charge))],
    ),
  );

  report.table("Doctor-wise Breakdown", {
    head: [["Doctor Name", "Total Tests", "Net Revenue (BDT)"]],
    body: groupRows(data, (row) => row.orderedBy || "Self")
      .sort((a, b) => b[1].length - a[1].length)
      .map(([name, rows]) => [name, rows.length, money(sumOf(rows, (row) => row.grandTotal))]),
  });

  if (type === "detailed") {
    report.table("Detailed Investigation Records (BDT)", {
      wide: true,
      head: [
        ["#", "Test No.", "Date", "Subject", "Patient", "Investigations", "Status", "Total", "Paid", "Due"],
      ],
      body: data.map((row, index) => [
        index + 1,
        row.testNumber,
        formatBDT(row.testDate, "dd/MM/yy"),
        row.subjectName
          ? `${row.subjectName} (${row.subjectLabel}, ${getSubjectAgeLabel(row)})`
          : row.subjectLabel || "N/A",
        row.patientFullName,
        row.selectedTests.join(", "),
        row.isCompleted ? "Done" : "Pending",
        money(Number(row.grandTotal)),
        money(Number(row.paidAmount)),
        money(getCalculatedDueAmount(row)),
      ]),
      foot: [[{ content: "TOTAL", colSpan: 7 }, money(revenue), money(collected), money(due)]],
      wrap: [5],
      bold: [4],
    });
  }

  // The staff member who recorded most of these investigations.
  const collector = groupRows(
    data.filter((row) => row.createdByName?.trim()),
    (row) => row.createdByName!.trim(),
  ).sort((a, b) => b[1].length - a[1].length)[0]?.[0];
  return report.finish(`HSI Center - ${title}  |  Collected by ${collector ?? printedBy}`);
}
