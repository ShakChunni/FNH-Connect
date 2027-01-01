import type { PdfReport } from "@/lib/pdf/report";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import {
  finishMedicineReport,
  formatNumber,
  formatTaka,
  safeText,
  shouldRender,
  startMedicineReport,
  stockSections,
} from "./reportHelpers";
import type { MedicineReportInput } from "./types";

export const buildMedicineInventoryReportDocument = async (input: MedicineReportInput) => {
  const report = await startMedicineReport(input, "Summary");
  stockSections(report, input);
  if (shouldRender(input.target, "purchases")) purchaseSection(report, input);
  if (shouldRender(input.target, "sales")) salesSection(report, input);
  return finishMedicineReport(report, input);
};

function purchaseSection(report: PdfReport, input: MedicineReportInput) {
  const { purchases, stats } = input.report;
  const suppliers = getPurchaseSummary(purchases);
  report.table(`Medicine Purchases (${formatNumber(stats.totalPurchasesCount)} records)`, {
    empty: "No purchases found for the selected period.",
    head: [["#", "Supplier", "Purchase Lines", "Total Qty", "Total Cost (BDT)"]],
    body: suppliers.map((item, index) => [
      index + 1,
      safeText(item.companyName),
      formatNumber(item.medicineCount),
      formatNumber(item.totalQuantity),
      formatTaka(item.totalAmount),
    ]),
    foot: [
      [
        "",
        "TOTAL",
        formatNumber(purchases.length),
        formatNumber(purchases.reduce((sum, purchase) => sum + purchase.quantity, 0)),
        formatTaka(stats.totalPurchasesAmount),
      ],
    ],
    bold: [1],
  });
}

function salesSection(report: PdfReport, input: MedicineReportInput) {
  const { sales, stats } = input.report;
  report.table(`Medicine Sales (${formatNumber(stats.totalSalesCount)} records)`, {
    empty: "No sales found for the selected period.",
    head: [["#", "Patient", "Phone", "Sale Lines", "Total Qty", "Sale Amount (BDT)"]],
    body: getSalesSummary(sales).map((item, index) => [
      index + 1,
      safeText(item.patientName),
      safeText(item.phoneNumber, "-"),
      formatNumber(item.medicineCount),
      formatNumber(item.totalQuantity),
      formatTaka(item.totalAmount),
    ]),
    foot: [
      [
        "",
        "TOTAL",
        "",
        formatNumber(sales.length),
        formatNumber(sales.reduce((sum, sale) => sum + sale.quantity, 0)),
        formatTaka(stats.totalSalesAmount),
      ],
    ],
    bold: [1],
  });
}

export function generateMedicineInventoryReport(
  input: MedicineReportInput,
  preview?: PrintPreview,
) {
  return printPdf(
    "Medicine inventory report",
    () => buildMedicineInventoryReportDocument(input),
    preview,
  );
}

interface PurchaseSummaryItem {
  companyName: string;
  medicineCount: number;
  totalQuantity: number;
  totalAmount: number;
}

function getPurchaseSummary(
  purchases: MedicineReportInput["report"]["purchases"],
): PurchaseSummaryItem[] {
  const companies = new Map<string, PurchaseSummaryItem>();

  for (const purchase of purchases) {
    const companyName = purchase.company?.name || "Unknown Company";
    const existing = companies.get(companyName);

    if (existing) {
      existing.medicineCount += 1;
      existing.totalQuantity += purchase.quantity;
      existing.totalAmount += purchase.totalAmount;
    } else {
      companies.set(companyName, {
        companyName,
        medicineCount: 1,
        totalQuantity: purchase.quantity,
        totalAmount: purchase.totalAmount,
      });
    }
  }

  return Array.from(companies.values()).sort((a, b) =>
    a.companyName.localeCompare(b.companyName),
  );
}

interface SalesSummaryItem {
  patientName: string;
  phoneNumber: string | null;
  medicineCount: number;
  totalQuantity: number;
  totalAmount: number;
}

function getSalesSummary(
  sales: MedicineReportInput["report"]["sales"],
): SalesSummaryItem[] {
  const patients = new Map<string, SalesSummaryItem>();

  for (const sale of sales) {
    const patientName = sale.patient?.fullName || "Unknown Patient";
    const phoneNumber = sale.patient?.phoneNumber || null;
    const key = `${patientName}-${phoneNumber || ""}`;
    const existing = patients.get(key);

    if (existing) {
      existing.medicineCount += 1;
      existing.totalQuantity += sale.quantity;
      existing.totalAmount += sale.totalAmount;
    } else {
      patients.set(key, {
        patientName,
        phoneNumber,
        medicineCount: 1,
        totalQuantity: sale.quantity,
        totalAmount: sale.totalAmount,
      });
    }
  }

  return Array.from(patients.values()).sort((a, b) =>
    a.patientName.localeCompare(b.patientName),
  );
}
