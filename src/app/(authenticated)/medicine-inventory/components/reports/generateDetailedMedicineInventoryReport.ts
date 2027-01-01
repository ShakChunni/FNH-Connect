import type { RowInput } from "jspdf-autotable";
import type { PdfReport } from "@/lib/pdf/report";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import {
  finishMedicineReport,
  formatDate,
  formatNumber,
  formatTaka,
  safeText,
  shouldRender,
  startMedicineReport,
  stockSections,
} from "./reportHelpers";
import type { MedicineReportInput } from "./types";

export const buildDetailedMedicineInventoryReportDocument = async (input: MedicineReportInput) => {
  const report = await startMedicineReport(input, "Detailed");
  stockSections(report, input);
  if (shouldRender(input.target, "purchases")) purchaseSection(report, input);
  if (shouldRender(input.target, "sales")) salesSection(report, input);
  return finishMedicineReport(report, input);
};

function purchaseSection(report: PdfReport, input: MedicineReportInput) {
  const { purchases } = input.report;
  report.table(`Medicine Purchases (${formatNumber(purchases.length)} records, BDT)`, {
    wide: true,
    empty: "No purchases found for the selected period.",
    head: [
      [
        "Invoice #",
        "Supplier",
        "Medicine",
        "Group",
        "Qty",
        "Unit Cost",
        "VAT + Tax",
        "Discount",
        "Total Cost",
        "Date",
      ],
    ],
    body: purchases.map((purchase) => [
      safeText(purchase.invoiceNumber),
      safeText(purchase.company?.name, "Unknown Supplier"),
      safeText(purchase.medicine?.brandName || purchase.medicine?.genericName),
      safeText(purchase.medicine?.group?.name, "Unknown Group"),
      formatNumber(purchase.quantity),
      formatTaka(purchase.unitPrice),
      formatTaka(purchase.vatTax),
      formatTaka(purchase.discountAmount),
      formatTaka(purchase.totalAmount),
      formatDate(purchase.purchaseDate),
    ]),
    bold: [2],
  });
}

/** One table for all patients, with a shaded line above each patient's medicines. */
function salesSection(report: PdfReport, input: MedicineReportInput) {
  const head = [
    "Medicine",
    "Group",
    "Source Supplier",
    "Qty",
    "Sale Price",
    "Sale Total",
    "Patient Source",
    "Date",
  ];
  const patientRows: number[] = [];
  const body: RowInput[] = [];
  for (const group of getPatientSaleGroups(input.report.sales)) {
    const phone = group.phoneNumber ? ` (${group.phoneNumber})` : "";
    const lines = `${formatNumber(group.sales.length)} sale line${group.sales.length === 1 ? "" : "s"}`;
    patientRows.push(body.length);
    body.push([
      {
        content: `${group.patientName}${phone} - ${lines} - BDT ${formatTaka(group.totalAmount)}`,
        colSpan: head.length,
      },
    ]);
    for (const sale of group.sales) {
      body.push([
        safeText(sale.medicine?.brandName || sale.medicine?.genericName),
        safeText(sale.medicine?.group?.name, "Unknown Group"),
        safeText(sale.purchase?.company?.name, "Unknown Supplier"),
        formatNumber(sale.quantity),
        formatTaka(sale.unitPrice),
        formatTaka(sale.totalAmount),
        sale.admission?.admissionNumber ? `Adm: ${sale.admission.admissionNumber}` : "Walk-in",
        formatDate(sale.saleDate),
      ]);
    }
  }
  report.table(`Medicine Sales (${formatNumber(input.report.sales.length)} records, BDT)`, {
    wide: true,
    empty: "No sales found for the selected period.",
    head: [head],
    body,
    strongRows: patientRows,
  });
}

export function generateDetailedMedicineInventoryReport(
  input: MedicineReportInput,
  preview?: PrintPreview,
) {
  return printPdf(
    "Detailed medicine inventory report",
    () => buildDetailedMedicineInventoryReportDocument(input),
    preview,
  );
}

interface PatientSaleGroup {
  patientName: string;
  phoneNumber: string | null;
  sales: MedicineReportInput["report"]["sales"];
  totalAmount: number;
}

function getPatientSaleGroups(
  sales: MedicineReportInput["report"]["sales"],
): PatientSaleGroup[] {
  const groups = new Map<string, PatientSaleGroup>();

  for (const sale of sales) {
    const patientName = sale.patient?.fullName || "Unknown Patient";
    const phoneNumber = sale.patient?.phoneNumber || null;
    const key = `${patientName}-${phoneNumber || ""}`;
    const existing = groups.get(key);

    if (existing) {
      existing.sales.push(sale);
      existing.totalAmount += sale.totalAmount;
    } else {
      groups.set(key, {
        patientName,
        phoneNumber,
        sales: [sale],
        totalAmount: sale.totalAmount,
      });
    }
  }

  return Array.from(groups.values()).sort((a, b) =>
    a.patientName.localeCompare(b.patientName),
  );
}
