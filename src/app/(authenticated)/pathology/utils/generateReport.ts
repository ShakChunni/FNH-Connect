import { money } from "@/lib/pdf/receipt";
import { groupRows, percent, PdfReport, reportPeriodLabel, sideBySide, sumOf } from "@/lib/pdf/report";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { getTestByCode, PATHOLOGY_TESTS } from "../constants/pathologyTests";
import { PathologyPatientData } from "../types";

interface ReportFilters {
  dateRange?: string;
  startDate?: Date | null;
  endDate?: Date | null;
  status?: string;
  orderedById?: number | null;
  doneById?: number | null;
  testNames?: string[];
}

const extractTestNames = (testResults: unknown): string[] => {
  const tests =
    testResults && typeof testResults === "object" && "tests" in testResults
      ? testResults.tests
      : testResults;
  return Array.isArray(tests) ? tests.filter((test): test is string => typeof test === "string") : [];
};

const findTest = (codeOrName: string) =>
  getTestByCode(codeOrName) ??
  PATHOLOGY_TESTS.find((test) => test.name.toLowerCase() === codeOrName.toLowerCase());

export function generatePathologyReport(
  data: PathologyPatientData[],
  type: "summary" | "detailed",
  filters?: ReportFilters,
  preview?: PrintPreview,
) {
  return printPdf("Pathology report", () => buildPathologyReport(data, type, filters), preview);
}

async function buildPathologyReport(
  data: PathologyPatientData[],
  type: "summary" | "detailed",
  filters?: ReportFilters,
) {
  const title = type === "summary" ? "Pathology Summary Report" : "Detailed Pathology Report";
  const report = await PdfReport.start({
    brand: "fnh",
    title,
    details: [reportPeriodLabel(filters), `${data.length} record(s)`],
  });

  const completed = data.filter((row) => row.isCompleted).length;
  const revenue = sumOf(data, (row) => row.grandTotal);
  const collected = sumOf(data, (row) => row.paidAmount);
  const due = sumOf(data, (row) => row.dueAmount);

  report.stats([
    { label: "Total Tests", value: data.length },
    { label: "Completed", value: completed },
    { label: "Pending", value: data.length - completed },
    { label: "Completion Rate", value: percent(completed, data.length) },
    { label: "Test Charges", value: `BDT ${money(sumOf(data, (row) => row.testCharge))}` },
    { label: "Discount", value: `- BDT ${money(sumOf(data, (row) => row.discountAmount))}` },
    { label: "Net Revenue", value: `BDT ${money(revenue)}` },
    { label: "Collection Rate", value: percent(collected, revenue) },
    { label: "Amount Collected", value: `BDT ${money(collected)}` },
    { label: "Amount Due", value: `BDT ${money(due)}` },
  ]);

  // Catalogue prices are pre-discount charges, not recognized net revenue.
  const tests = groupRows(
    data.flatMap((row) => extractTestNames(row.testResults)),
    (code) => code,
  )
    .map(([code, uses]) => {
      const test = findTest(code);
      return { name: test?.name ?? code, count: uses.length, charge: (test?.price ?? 0) * uses.length };
    })
    .sort((a, b) => b.count - a.count);

  report.table(
    "Individual Tests Breakdown",
    sideBySide(
      ["Test Name", "Times", "Charge (BDT)"],
      tests.map((test) => [test.name, test.count, money(test.charge)]),
      ["TOTAL", sumOf(tests, (test) => test.count), money(sumOf(tests, (test) => test.charge))],
    ),
  );

  report.table("Doctor-wise Breakdown", {
    head: [["Doctor", "Tests", "Net Revenue (BDT)"]],
    body: groupRows(data, (row) => row.orderedBy || "Self")
      .sort((a, b) => b[1].length - a[1].length)
      .map(([name, rows]) => [name, rows.length, money(sumOf(rows, (row) => row.grandTotal))]),
  });

  if (type === "detailed") {
    report.table("Detailed Test Records (BDT)", {
      wide: true,
      head: [
        [
          "#",
          "Test No.",
          "Date",
          "Doctor",
          "Patient",
          "Tests",
          "Created By",
          "Status",
          "Total",
          "Paid",
          "Due",
        ],
      ],
      body: data.map((row, index) => [
        index + 1,
        row.testNumber || "",
        formatBDT(row.testDate, "dd/MM/yy"),
        row.orderedBy || "Self",
        row.patientFullName || "",
        extractTestNames(row.testResults).join(", ") || row.testCategory || "",
        row.createdByName || "Unknown",
        row.isCompleted ? "Completed" : "Pending",
        money(row.grandTotal),
        money(row.paidAmount),
        money(row.dueAmount),
      ]),
      foot: [[{ content: "TOTAL", colSpan: 8 }, money(revenue), money(collected), money(due)]],
      wrap: [5],
      bold: [4],
    });
  }

  return report.finish(`Feroza Nursing Home - ${title}`);
}
