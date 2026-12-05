/**
 * Detailed Cash Collection Report Generator
 * Professional PDF report with full payment breakdown including patient names
 */

import { printPdf, type PrintPreview } from "@/lib/printPreview";
import jsPDF, { GState } from "jspdf";
import autoTable from "jspdf-autotable";
import type { CashReportBranding, DetailedCashReportData } from "./types";
import { formatBDT } from "@/lib/timezone";

// FNH Brand Colors
const COLORS = {
  primary: "#020617",
  accent: "#1d4ed8",
  text: "#000000",
  lightText: "#1a202c",
  border: "#cbd5e1",
  faint: "#f1f5f9",
  success: "#16a34a",
  danger: "#dc2626",
};

const COMPANY_INFO: CashReportBranding = {
  name: "Feroza Nursing Home",
  address:
    "1257, Sholakia, Khorompatti Kishoreganj Sadar, Kishoreganj Dhaka, Bangladesh",
  email: "Email: firozanursinghome@gmail.com",
  phone: "Mobile: +8801726219350, +8801701295016, +8801787993086",
  logoPath: "/fnh-logo.png",
  thankYouText: "Thank you for choosing Feroza Nursing Home",
};

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable: {
    finalY: number;
  };
}

const loadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = src;
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
  });
};

const formatCurrency = (amount: number): string => {
  return `BDT ${new Intl.NumberFormat("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)}`;
};

const formatTime = (dateString: string): string => {
  return formatBDT(dateString, "h:mm a");
};

const formatDateTime = (dateString: string): string => {
  return formatBDT(dateString, "MMM dd, hh:mm a");
};

const safeText = (value: string | null | undefined, fallback = "N/A"): string => {
  if (!value) {
    return fallback;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
};

/**
 * Draw a subtle logo watermark
 */
const getLastAutoTableFinalY = (doc: jsPDF): number => {
  return (doc as JsPdfWithAutoTable).lastAutoTable.finalY;
};

const drawLogoWatermark = async (doc: jsPDF, logoPath: string) => {
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;

  try {
    const logo = await loadImage(logoPath);
    doc.saveGraphicsState();
    doc.setGState(new GState({ opacity: 0.04 }));
    const logoSize = 100;
    const logoX = pageWidth / 2 - logoSize / 2;
    const logoY = pageHeight * 0.65 - logoSize / 2;
    doc.addImage(logo, "PNG", logoX, logoY, logoSize, logoSize);
    doc.restoreGraphicsState();
  } catch (e) {
    // Silently fail if logo not available
  }
};

/**
 * Generate Detailed Cash Collection Report PDF
 */
export function generateDetailedCashReport(
  data: DetailedCashReportData,
  preview?: PrintPreview,
) {
  return printPdf(data.branding?.name === "HSI Center" ? "Detailed HSI cash report" : "Detailed cash report", () => buildDetailedCashReport(data), preview);
}

async function buildDetailedCashReport(
  data: DetailedCashReportData,
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  const margin = 15;
  const branding = data.branding ?? COMPANY_INFO;
  const contactLine = branding.email
    ? `${branding.phone}  |  ${branding.email}`
    : branding.phone;

  // Draw watermark on first page
  await drawLogoWatermark(doc, branding.logoPath);

  let currentY = 10;

  // === HEADER ===
  try {
    const logo = await loadImage(branding.logoPath);
    const logoW = 20;
    const logoH = 20;
    const logoX = pageWidth / 2 - logoW / 2;
    doc.addImage(logo, "PNG", logoX, currentY, logoW, logoH);
  } catch (e) {}

  currentY = 35;

  // Hospital Name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.setTextColor(COLORS.primary);
  doc.text(branding.name, pageWidth / 2, currentY, { align: "center" });
  currentY += 7;

  // Address & Contact
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(COLORS.lightText);
  doc.text(branding.address, pageWidth / 2, currentY, { align: "center" });
  currentY += 5;
  doc.text(contactLine, pageWidth / 2, currentY, { align: "center" });
  currentY += 5;

  if (branding.department) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.accent);
    doc.text(branding.department, pageWidth / 2, currentY, {
      align: "center",
    });
    currentY += 5;
  }

  currentY += 1;

  // Divider
  doc.setDrawColor(COLORS.border);
  doc.setLineWidth(0.5);
  doc.line(margin, currentY, pageWidth - margin, currentY);
  currentY += 8;

  // Report Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(COLORS.primary);
  doc.text(
    data.reportTitle || "DETAILED CASH COLLECTION REPORT",
    pageWidth / 2,
    currentY,
    {
      align: "center",
    },
  );
  currentY += 8;

  // === REPORT INFO BOX ===
  const contentWidth = pageWidth - margin * 2;
  const boxPadding = 5;
  const rowHeight = 6;
  const boxHeight = boxPadding * 2 + rowHeight * 4;

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, currentY, contentWidth, boxHeight, 2, 2, "F");
  doc.setDrawColor(COLORS.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, currentY, contentWidth, boxHeight, 2, 2, "S");

  let infoY = currentY + boxPadding + 4;
  doc.setFontSize(10);

  // Info rows
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.lightText);
  doc.text("Staff:", margin + boxPadding, infoY);
  doc.setTextColor(COLORS.primary);
  doc.setFont("helvetica", "normal");
  doc.text(data.staffName, margin + boxPadding + 15, infoY);

  const col2X = margin + contentWidth * 0.5;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.lightText);
  doc.text("Dept:", col2X, infoY);
  doc.setTextColor(COLORS.primary);
  doc.setFont("helvetica", "normal");
  doc.text(data.departmentFilter, col2X + 14, infoY);

  // Row 2: Period | Transactions
  infoY += rowHeight;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.lightText);
  doc.text("Period:", margin + boxPadding, infoY);
  doc.setTextColor(COLORS.primary);
  doc.setFont("helvetica", "normal");
  doc.text(data.periodLabel, margin + boxPadding + 18, infoY);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.lightText);
  doc.text("Transactions:", col2X, infoY);
  doc.setTextColor(COLORS.primary);
  doc.setFont("helvetica", "normal");
  doc.text(data.transactionCount.toString(), col2X + 30, infoY);

  // Row 3: Patient activity
  infoY += rowHeight;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.lightText);
  doc.text("Admitted:", margin + boxPadding, infoY);
  doc.setTextColor(COLORS.primary);
  doc.setFont("helvetica", "normal");
  doc.text((data.admittedPatientCount ?? 0).toString(), margin + boxPadding + 19, infoY);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.lightText);
  doc.text("Interacted:", col2X, infoY);
  doc.setTextColor(COLORS.primary);
  doc.setFont("helvetica", "normal");
  doc.text((data.transactedPatientCount ?? 0).toString(), col2X + 22, infoY);

  // Row 4: Date range | Generated
  infoY += rowHeight;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.lightText);
  doc.text("Range:", margin + boxPadding, infoY);
  doc.setTextColor(COLORS.primary);
  doc.setFont("helvetica", "normal");
  doc.text(
    `${data.startDate} - ${data.endDate}`,
    margin + boxPadding + 17,
    infoY,
  );

  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.lightText);
  doc.text("Generated:", col2X, infoY);
  doc.setTextColor(COLORS.primary);
  doc.setFont("helvetica", "normal");
  doc.text(data.generatedAt, col2X + 25, infoY);

  currentY += boxHeight + 10;

  // === OVERALL SUMMARY ===
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(COLORS.primary);
  doc.text("Overall Summary", margin, currentY);
  currentY += 6;

  autoTable(doc, {
    startY: currentY,
    head: [["Total Collected", "Total Refunded", "Net Cash"]],
    body: [
      [
        formatCurrency(data.totalCollected),
        formatCurrency(data.totalRefunded),
        formatCurrency(data.netCash),
      ],
    ],
    theme: "plain",
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: COLORS.lightText,
      fontStyle: "bold",
      fontSize: 9,
      cellPadding: 3,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 11,
      fontStyle: "bold",
      cellPadding: 4,
      halign: "center",
      textColor: COLORS.primary,
    },
    columnStyles: {
      0: { cellWidth: contentWidth / 3 },
      1: { cellWidth: contentWidth / 3 },
      2: { cellWidth: contentWidth / 3 },
    },
    margin: { left: margin, right: margin },
  });

  currentY = getLastAutoTableFinalY(doc) + 10;

  // === DEPARTMENT SUMMARY (moved to top) ===
  if (data.departmentBreakdown.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(COLORS.primary);
    doc.text("Department Breakdown", margin, currentY);
    currentY += 6;

    const deptTableData = data.departmentBreakdown.map((dept, index) => [
      (index + 1).toString(),
      dept.departmentName,
      dept.transactionCount.toString(),
      formatCurrency(dept.totalCollected),
    ]);

    deptTableData.push([
      "",
      "TOTAL",
      data.transactionCount.toString(),
      formatCurrency(data.totalCollected),
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [["#", "Department", "Txns", "Amount"]],
      body: deptTableData,
      theme: "plain",
      headStyles: {
        fillColor: COLORS.primary,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "left",
        cellPadding: 3,
        fontSize: 9,
      },
      bodyStyles: {
        textColor: COLORS.text,
        cellPadding: 3,
        fontSize: 9,
      },
      columnStyles: {
        0: { cellWidth: 12, halign: "center" },
        1: { cellWidth: "auto", fontStyle: "bold" },
        2: { cellWidth: 25, halign: "center" },
        3: { cellWidth: 45, halign: "right", fontStyle: "bold" },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      didParseCell: (cellData) => {
        if (cellData.row.index === deptTableData.length - 1) {
          cellData.cell.styles.fontStyle = "bold";
          cellData.cell.styles.fillColor = [241, 245, 249];
        }
      },
      margin: { left: margin, right: margin },
    });

    currentY = getLastAutoTableFinalY(doc) + 10;
  }

  // === DETAILED SHIFT & PAYMENT BREAKDOWN ===
  if (data.shifts && data.shifts.length > 0) {
    for (let shiftIndex = 0; shiftIndex < data.shifts.length; shiftIndex++) {
      const shift = data.shifts[shiftIndex];

      // Check if we need a new page
      if (currentY > pageHeight - 80) {
        doc.addPage();
        await drawLogoWatermark(doc, branding.logoPath);
        currentY = 20;
      }

      // Shift header with date - clean format (descending numbering)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(COLORS.primary);

      if (shift.staffName) {
        const staffLines = doc.splitTextToSize(shift.staffName, pageWidth - 2 * margin);
        doc.text(staffLines, margin, currentY);
        currentY += 5 * staffLines.length;
      }
      const shiftLabel =
        data.shifts.length > 1 ? `#${data.shifts.length - shiftIndex}` : "";
      const timeRange = shift.endTime
        ? `${formatTime(shift.startTime)} - ${formatTime(shift.endTime)}`
        : `${formatTime(shift.startTime)} - now`;
      const statusBadge = shift.isActive ? " [Active]" : " [Closed]";

      doc.text(
        `Shift ${shiftLabel} - ${shift.shiftDate} | ${timeRange}${statusBadge}`,
        margin,
        currentY,
      );
      currentY += 6; // More spacing before table

      // Combine payments and refunds into a single sorted list
      interface TransactionRow {
        type: "payment" | "refund";
        regId: string;
        timestamp: number;
        dateTime: string;
        patient: string;
        service: string;
        dept: string;
        amount: number;
        amountDisplay: string;
      }

      const allTransactions: TransactionRow[] = [];

      // Add payments
      for (const payment of shift.payments) {
        allTransactions.push({
          type: "payment",
          regId: safeText(payment.registrationId),
          timestamp: new Date(payment.paymentDate).getTime(),
          dateTime: formatDateTime(payment.paymentDate),
          patient: safeText(payment.patientName, "Unknown"),
          service: safeText(payment.serviceName, "Payment"),
          dept: safeText(payment.departmentName),
          amount: payment.amount,
          amountDisplay: formatCurrency(payment.amount),
        });
      }

      // Add refunds (highlighted in red)
      for (const refund of shift.refunds || []) {
        allTransactions.push({
          type: "refund",
          regId: safeText(refund.registrationId),
          timestamp: new Date(refund.refundDate).getTime(),
          dateTime: formatDateTime(refund.refundDate),
          patient: safeText(refund.patientName, "Unknown"),
          service: safeText(refund.serviceName, "Refund"),
          dept: safeText(refund.departmentName),
          amount: refund.amount,
          amountDisplay: `-${formatCurrency(refund.amount)}`,
        });
      }

      // Sort by date (newest first)
      allTransactions.sort((a, b) => b.timestamp - a.timestamp);

      if (allTransactions.length > 0) {
        const transactionRows = allTransactions.map((tx) => [
          tx.regId,
          tx.dateTime,
          tx.patient.length > 22
            ? tx.patient.substring(0, 20) + "..."
            : tx.patient,
          tx.service.length > 18
            ? tx.service.substring(0, 16) + "..."
            : tx.service,
          tx.dept,
          tx.amountDisplay,
        ]);

        autoTable(doc, {
          startY: currentY,
          head: [
            ["Reg ID", "Date/Time", "Patient", "Service", "Dept", "Amount"],
          ],
          body: transactionRows,
          theme: "plain",
          headStyles: {
            fillColor: [30, 41, 59], // Slate 800
            textColor: [255, 255, 255],
            fontStyle: "bold",
            fontSize: 7,
            cellPadding: 3,
          },
          bodyStyles: {
            fontSize: 7,
            cellPadding: 3,
            textColor: COLORS.text,
          },
          columnStyles: {
            0: { cellWidth: 24 }, // Reg ID
            1: { cellWidth: 32 }, // Date/Time
            2: { cellWidth: 40 }, // Patient - wider
            3: { cellWidth: 32 }, // Service
            4: { cellWidth: 26 }, // Dept
            5: { cellWidth: 26, halign: "right", fontStyle: "bold" }, // Amount
          },
          alternateRowStyles: {
            fillColor: [248, 250, 252],
          },
          margin: { left: margin, right: margin },
          didParseCell: (cellData) => {
            if (cellData.section === "body") {
              const rowIndex = cellData.row.index;
              const tx = allTransactions[rowIndex];
              if (tx?.type === "refund") {
                // Highlight refund rows in red
                cellData.cell.styles.textColor = COLORS.danger;
                cellData.cell.styles.fontStyle = "bold";
                if (cellData.column.index === 5) {
                  cellData.cell.styles.fontStyle = "bold";
                }
              }
            }
          },
        });

        currentY = getLastAutoTableFinalY(doc) + 10;
      } else {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(9);
        doc.setTextColor(COLORS.lightText);
        doc.text("No payments recorded for this shift.", margin, currentY);
        currentY += 10;
      }
    }
  }

  // === FOOTER (on last page) ===
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const footerY = pageHeight - 15;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(COLORS.lightText);

    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, footerY, {
      align: "right",
    });

    doc.text(
      "NB: This is a computer generated detailed report.",
      pageWidth / 2,
      footerY,
      { align: "center" },
    );
  }

  doc.autoPrint();
  return doc;
}
