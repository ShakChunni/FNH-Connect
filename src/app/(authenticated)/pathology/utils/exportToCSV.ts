import type { PathologyPatientData } from "../types";
import { formatBDT } from "@/lib/timezone";
import { downloadClinicalCSV, downloadClinicalExcel, sortOldestFirst, type ClinicalReportScope } from "@/lib/clinicalSpreadsheet";

type PathologyExportRow = Pick<PathologyPatientData,
  "testNumber" | "testDate" | "patientFullName" | "mobileNumber" | "testCategory" |
  "isCompleted" | "orderedBy" | "testCharge" | "discountAmount" | "grandTotal" | "paidAmount" | "dueAmount"
>;

function pathologySpreadsheet(data: readonly PathologyExportRow[]) {
  return {
    sheetName: "Pathology",
    fileName: `pathology-export-${formatBDT(new Date(), "yyyy-MM-dd")}`,
    columns: [
      { label: "Test Number", width: 21 },
      { label: "Test Date", width: 15, format: "date" },
      { label: "Patient Name", width: 30 },
      { label: "Phone", width: 20 },
      { label: "Category", width: 32 },
      { label: "Status", width: 16 },
      { label: "Ordered By", width: 27 },
      { label: "Test Charge", width: 16, format: "amount" },
      { label: "Discount", width: 16, format: "amount" },
      { label: "Grand Total", width: 16, format: "amount" },
      { label: "Paid", width: 16, format: "amount" },
      { label: "Due", width: 16, format: "amount" },
    ] as const,
    rows: data.map((row) => [
      row.testNumber,
      formatBDT(row.testDate, "yyyy-MM-dd"),
      row.patientFullName,
      row.mobileNumber || "",
      row.testCategory,
      row.isCompleted ? "Completed" : "Pending",
      row.orderedBy || "Self",
      row.testCharge,
      row.discountAmount || 0,
      row.grandTotal,
      row.paidAmount,
      row.dueAmount,
    ]),
  };
}

export const exportPathologyToCSV = (data: readonly PathologyExportRow[]) =>
  downloadClinicalCSV(pathologySpreadsheet(data));

export const exportPathologyToExcel = (data: readonly PathologyExportRow[], scope: ClinicalReportScope) => {
  const orderedData = sortOldestFirst(
    data,
    (row) => row.testDate,
    (row) => row.testNumber,
  );
  return downloadClinicalExcel(pathologySpreadsheet(orderedData), scope);
};
