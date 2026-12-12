import type { InfertilityTestData } from "../types";
import { formatBDT } from "@/lib/timezone";
import { downloadClinicalCSV, downloadClinicalExcel, sortOldestFirst, type ClinicalReportScope } from "@/lib/clinicalSpreadsheet";

type InvestigationExportRow = Pick<InfertilityTestData,
  "testNumber" | "testDate" | "patientFullName" | "subjectName" | "subjectLabel" |
  "mobileNumber" | "caseNumber" | "orderedBy" | "selectedTests" | "testCategory" |
  "isCompleted" | "testCharge" | "discountAmount" | "grandTotal" | "paidAmount" | "createdAt"
>;

function investigationSpreadsheet(data: readonly InvestigationExportRow[]) {
  return {
    sheetName: "HSI Investigations",
    fileName: `infertility_investigations_${formatBDT(new Date(), "yyyy-MM-dd")}`,
    columns: [
      { label: "Test Number", width: 21 },
      { label: "Date", width: 15, format: "date" },
      { label: "Patient Name", width: 30 },
      { label: "Subject", width: 32 },
      { label: "Phone Number", width: 20 },
      { label: "Case Number", width: 22 },
      { label: "Ordered By", width: 27 },
      { label: "Investigations", width: 42 },
      { label: "Status", width: 16 },
      { label: "Test Charge", width: 16, format: "amount" },
      { label: "Discount", width: 16, format: "amount" },
      { label: "Grand Total", width: 16, format: "amount" },
      { label: "Paid Amount", width: 16, format: "amount" },
      { label: "Due Amount", width: 16, format: "amount" },
      { label: "Created At", width: 23, format: "datetime" },
    ] as const,
    rows: data.map((row) => [
      row.testNumber,
      formatBDT(row.testDate, "yyyy-MM-dd"),
      row.patientFullName,
      row.subjectName ? `${row.subjectLabel}: ${row.subjectName}` : row.subjectLabel,
      row.mobileNumber || "N/A",
      row.caseNumber,
      row.orderedBy || "Self",
      row.selectedTests.length > 0 ? row.selectedTests.join("; ") : row.testCategory || "",
      row.isCompleted ? "Completed" : "Pending",
      row.testCharge,
      row.discountAmount || 0,
      row.grandTotal,
      row.paidAmount,
      Math.max(0, Number(row.grandTotal) - Number(row.paidAmount)),
      formatBDT(row.createdAt, "yyyy-MM-dd HH:mm:ss"),
    ]),
  };
}

export const exportInvestigationsToCSV = (data: readonly InvestigationExportRow[]) =>
  downloadClinicalCSV(investigationSpreadsheet(data));

export const exportInvestigationsToExcel = (data: readonly InvestigationExportRow[], scope: ClinicalReportScope) => {
  const orderedData = sortOldestFirst(
    data,
    (row) => row.testDate,
    (row) => `${row.createdAt ?? ""}|${row.testNumber}`,
  );
  return downloadClinicalExcel(investigationSpreadsheet(orderedData), scope);
};
