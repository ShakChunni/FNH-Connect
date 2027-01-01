import { money } from "@/lib/pdf/receipt";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { departmentSection, finishCashReport, startCashReport } from "./cashReportSections";
import type { DetailedCashReportData, ShiftDetailedSummary } from "./types";

const formatTime = (date: string) => formatBDT(date, "h:mm a");
const safeText = (value: string | null | undefined, fallback = "N/A") => value?.trim() || fallback;

/** Every payment and refund, listed under the shift that handled it. */
export function generateDetailedCashReport(data: DetailedCashReportData, preview?: PrintPreview) {
  return printPdf(
    data.brand === "hsi" ? "Detailed HSI cash report" : "Detailed cash report",
    () => buildDetailedCashReport(data),
    preview,
  );
}

/** The Reg ID has its own column, so it is not printed again after the service. */
const serviceOf = (name: string | null | undefined, regId: string | null | undefined, fallback: string) =>
  safeText(regId ? name?.replace(` - ${regId}`, "") : name, fallback);

function shiftTransactions(shift: ShiftDetailedSummary) {
  const payments = shift.payments.map((payment) => ({
    ...payment,
    date: payment.paymentDate,
    service: serviceOf(payment.serviceName, payment.registrationId, "Payment"),
    refunded: false,
    shown: money(payment.amount),
  }));
  const refunds = (shift.refunds ?? []).map((refund) => ({
    ...refund,
    date: refund.refundDate,
    service: `REFUND - ${serviceOf(refund.serviceName, refund.registrationId, "Refund")}`,
    refunded: true,
    shown: `- ${money(refund.amount)}`,
  }));
  return [...payments, ...refunds].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
}

async function buildDetailedCashReport(data: DetailedCashReportData) {
  const report = await startCashReport(data, "DETAILED CASH COLLECTION REPORT");
  departmentSection(report, data);

  const shifts = data.shifts ?? [];
  shifts.forEach((shift, index) => {
    const number = shifts.length > 1 ? ` #${shifts.length - index}` : "";
    const time = `${formatTime(shift.startTime)} - ${shift.endTime ? formatTime(shift.endTime) : "now"}`;
    const heading = [
      shift.staffName,
      `Shift${number}`,
      shift.shiftDate,
      time,
      shift.isActive ? "Active" : "Closed",
    ]
      .filter(Boolean)
      .join("  |  ");

    const transactions = shiftTransactions(shift);
    report.table(heading, {
      empty: "No payments recorded for this shift.",
      head: [["Reg ID", "Date/Time", "Patient", "Service", "Dept", "Amount (BDT)"]],
      body: transactions.map((row) => [
        safeText(row.registrationId),
        formatBDT(row.date, "MMM dd, hh:mm a"),
        safeText(row.patientName, "Unknown"),
        row.service,
        safeText(row.departmentName),
        row.shown,
      ]),
      bold: [2, 5],
      strongRows: transactions.flatMap((row, rowIndex) => (row.refunded ? [rowIndex] : [])),
    });
  });

  return finishCashReport(report, data);
}
