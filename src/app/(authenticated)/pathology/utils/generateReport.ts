import { printPdf, type PrintPreview } from "@/lib/printPreview";
import jsPDF from "jspdf";
import autoTable, { type Table } from "jspdf-autotable";
import { PathologyPatientData } from "../types";
import { format } from "date-fns";
import { formatBDT } from "@/lib/timezone";
import { PATHOLOGY_TESTS, getTestByCode } from "../constants/pathologyTests";

// FNH Brand Colors
const COLORS = {
  primary: "#020617", // darker navy
  accent: "#1d4ed8", // darker blue
  success: "#059669", // green for positive
  warning: "#d97706", // amber for due
  text: "#000000", // pure black
  lightText: "#1a202c", // darker gray
  border: "#cbd5e1",
  faint: "#f1f5f9",
};

const COMPANY_INFO = {
  name: "Feroza Nursing Home",
  address:
    "1257, Sholakia, Khorompatti Kishoreganj Sadar, Kishoreganj Dhaka, Bangladesh",
  email: "Email: firozanursinghome@gmail.com",
  phone: "Mobile: +8801726219350, +8801701295016, +8801787993086",
};

const loadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = src;
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
  });
};

type AutoTableDocument = jsPDF & {
  lastAutoTable?: Table;
};

const getLastTableFinalY = (doc: AutoTableDocument): number => {
  return doc.lastAutoTable?.finalY ?? 0;
};

const extractTestNames = (testResults: unknown): string[] => {
  if (Array.isArray(testResults)) {
    return testResults.filter((test): test is string => typeof test === "string");
  }

  if (
    testResults &&
    typeof testResults === "object" &&
    "tests" in testResults
  ) {
    const tests = testResults.tests;
    if (Array.isArray(tests)) {
      return tests.filter((test): test is string => typeof test === "string");
    }
  }

  return [];
};

const drawHeader = async (doc: jsPDF, title: string, dateRange?: string) => {
  const pageWidth = doc.internal.pageSize.width;
  const margin = 15;
  let currentY = 10;

  try {
    const logo = await loadImage("/fnh-logo.png");
    const logoW = 20;
    const logoH = 20;
    const logoX = pageWidth / 2 - logoW / 2;
    doc.addImage(logo, "PNG", logoX, currentY, logoW, logoH);
  } catch (e) {}

  currentY = 35;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(COLORS.primary);
  doc.text(COMPANY_INFO.name, pageWidth / 2, currentY, { align: "center" });
  currentY += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(COLORS.lightText);
  doc.text(COMPANY_INFO.address, pageWidth / 2, currentY, { align: "center" });
  currentY += 5;
  doc.text(
    `${COMPANY_INFO.phone}  |  ${COMPANY_INFO.email}`,
    pageWidth / 2,
    currentY,
    { align: "center" }
  );
  currentY += 8;

  doc.setDrawColor(COLORS.border);
  doc.setLineWidth(0.5);
  doc.line(margin, currentY, pageWidth - margin, currentY);
  currentY += 8;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(COLORS.primary);
  doc.text(title, pageWidth / 2, currentY, { align: "center" });
  currentY += 7;

  if (dateRange) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(COLORS.lightText);
    doc.text(`Report Period: ${dateRange}`, pageWidth / 2, currentY, {
      align: "center",
    });
    currentY += 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(COLORS.text);
    doc.text(
      `Generated: ${formatBDT(new Date(), "PPpp")}`,
      pageWidth / 2,
      currentY,
      {
        align: "center",
      }
    );
    currentY += 8;
  }

  return currentY;
};

// Clean metric box - simple and readable
const drawMetricBox = (
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  value: string,
  _accentColor: string = COLORS.primary, // unused, kept for compatibility
  valueColor: string = COLORS.primary
) => {
  // Background fill - subtle off-white (matches general-admission)
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(x, y, width, height, 3, 3, "F");

  // Border - matches general-admission
  doc.setDrawColor(COLORS.border);
  doc.roundedRect(x, y, width, height, 3, 3, "S");

  // Label text - bold, muted
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(COLORS.lightText);
  doc.text(label, x + 5, y + 8);

  // Value text - bold, colored
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(valueColor);
  doc.text(value, x + 5, y + 18);
};

interface ReportFilters {
  dateRange?: string;
  startDate?: Date | null;
  endDate?: Date | null;
  status?: string;
  orderedById?: number | null;
  doneById?: number | null;
  testNames?: string[];
}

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
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  const margin = 15;

  const title =
    type === "summary"
      ? "Pathology Summary Report"
      : "Detailed Pathology Report";

  // Format actual date range
  let dateStr = "All Time";
  if (filters?.startDate && filters?.endDate) {
    const startDateStr = format(filters.startDate, "MMMM dd, yyyy");
    const endDateStr = format(filters.endDate, "MMMM dd, yyyy");
    if (startDateStr === endDateStr) {
      dateStr = startDateStr;
    } else {
      dateStr = `${format(filters.startDate, "MMM dd, yyyy")} - ${format(
        filters.endDate,
        "MMM dd, yyyy"
      )}`;
    }
  } else if (filters?.dateRange && filters.dateRange !== "all") {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    switch (filters.dateRange) {
      case "today":
        dateStr = format(today, "MMMM dd, yyyy");
        break;
      case "yesterday":
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        dateStr = format(yesterday, "MMMM dd, yyyy");
        break;
      case "last7days":
        const last7Days = new Date(today);
        last7Days.setDate(last7Days.getDate() - 7);
        dateStr = `${format(last7Days, "MMM dd")} - ${format(
          today,
          "MMM dd, yyyy"
        )}`;
        break;
      case "last30days":
        const last30Days = new Date(today);
        last30Days.setDate(last30Days.getDate() - 30);
        dateStr = `${format(last30Days, "MMM dd")} - ${format(
          today,
          "MMM dd, yyyy"
        )}`;
        break;
      case "thisMonth":
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        dateStr = `${format(startOfMonth, "MMM dd")} - ${format(
          today,
          "MMM dd, yyyy"
        )}`;
        break;
      default:
        dateStr = filters.dateRange;
    }
  }

  let currentY = await drawHeader(doc, title, dateStr);

  // ═══════════════════════════════════════════════════════════════
  // KEY METRICS SECTION
  // ═══════════════════════════════════════════════════════════════

  const totalTests = data.length;
  const completedTests = data.filter((d) => d.isCompleted).length;
  const pendingTests = totalTests - completedTests;
  const completionRate =
    totalTests > 0 ? ((completedTests / totalTests) * 100).toFixed(1) : "0";

  // Calculate test charges (before discount)
  const totalTestCharges = data.reduce(
    (sum, item) => sum + (item.testCharge || 0),
    0
  );
  // Calculate total discount given
  const totalDiscount = data.reduce(
    (sum, item) => sum + (item.discountAmount || 0),
    0
  );
  const totalRevenue = data.reduce(
    (sum, item) => sum + (item.grandTotal || 0),
    0
  );
  const totalCollected = data.reduce(
    (sum, item) => sum + (item.paidAmount || 0),
    0
  );
  const totalDue = data.reduce((sum, item) => sum + (item.dueAmount || 0), 0);
  const collectionRate =
    totalRevenue > 0 ? ((totalCollected / totalRevenue) * 100).toFixed(1) : "0";

  // Draw Key Metrics Title with subtle underline
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(COLORS.primary);
  doc.text("Key Performance Metrics", margin, currentY);
  currentY += 2;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin, currentY, margin + 45, currentY);
  currentY += 6;

  // Row 1: Test Stats (4 boxes)
  const boxWidth = (pageWidth - margin * 2 - 12) / 4;
  const boxHeight = 26;
  const boxGap = 4;

  drawMetricBox(
    doc,
    margin,
    currentY,
    boxWidth,
    boxHeight,
    "Total Tests",
    totalTests.toString(),
    COLORS.primary,
    COLORS.primary
  );
  drawMetricBox(
    doc,
    margin + boxWidth + boxGap,
    currentY,
    boxWidth,
    boxHeight,
    "Completed",
    completedTests.toString(),
    COLORS.success,
    COLORS.success
  );
  drawMetricBox(
    doc,
    margin + (boxWidth + boxGap) * 2,
    currentY,
    boxWidth,
    boxHeight,
    "Pending",
    pendingTests.toString(),
    COLORS.warning,
    COLORS.warning
  );
  drawMetricBox(
    doc,
    margin + (boxWidth + boxGap) * 3,
    currentY,
    boxWidth,
    boxHeight,
    "Completion Rate",
    `${completionRate}%`,
    COLORS.accent,
    COLORS.accent
  );

  currentY += boxHeight + 4;

  // Row 2: Revenue breakdown (4 boxes)
  drawMetricBox(
    doc,
    margin,
    currentY,
    boxWidth,
    boxHeight,
    "Test Charges",
    `BDT ${totalTestCharges.toLocaleString()}`,
    "#64748b",
    COLORS.primary
  );
  drawMetricBox(
    doc,
    margin + boxWidth + boxGap,
    currentY,
    boxWidth,
    boxHeight,
    "Discount",
    `- BDT ${totalDiscount.toLocaleString()}`,
    "#ef4444",
    "#dc2626"
  );
  drawMetricBox(
    doc,
    margin + (boxWidth + boxGap) * 2,
    currentY,
    boxWidth,
    boxHeight,
    "Net Revenue",
    `BDT ${totalRevenue.toLocaleString()}`,
    COLORS.success,
    COLORS.success
  );
  drawMetricBox(
    doc,
    margin + (boxWidth + boxGap) * 3,
    currentY,
    boxWidth,
    boxHeight,
    "Collection Rate",
    `${collectionRate}%`,
    COLORS.accent,
    COLORS.accent
  );

  currentY += boxHeight + 4;

  // Row 3: Payment Status (2 larger boxes - Collected & Due)
  const wideBoxWidth = (pageWidth - margin * 2 - boxGap) / 2;

  drawMetricBox(
    doc,
    margin,
    currentY,
    wideBoxWidth,
    boxHeight,
    "Amount Collected",
    `BDT ${totalCollected.toLocaleString()}`,
    COLORS.success,
    COLORS.success
  );
  drawMetricBox(
    doc,
    margin + wideBoxWidth + boxGap,
    currentY,
    wideBoxWidth,
    boxHeight,
    "Amount Due",
    `BDT ${totalDue.toLocaleString()}`,
    totalDue > 0 ? "#ef4444" : COLORS.success,
    totalDue > 0 ? "#dc2626" : COLORS.success
  );

  currentY += boxHeight + 10;

  // ═══════════════════════════════════════════════════════════════
  // INDIVIDUAL TESTS BREAKDOWN (Not categories - individual tests!)
  // ═══════════════════════════════════════════════════════════════

  // Count each individual test across all records
  const testCountMap = new Map<
    string,
    { count: number; totalCharge: number; name: string }
  >();

  data.forEach((record) => {
    // testResults contains the selected test codes
    const testCodes = extractTestNames(record.testResults);

    testCodes.forEach((code: string) => {
      let testInfo = getTestByCode(code);

      // Fallback: Try to find by name if code lookup fails
      if (!testInfo) {
        testInfo = PATHOLOGY_TESTS.find(
          (t) => t.name === code || t.name.toLowerCase() === code.toLowerCase()
        );
      }

      const testName = testInfo?.name || code;
      const testPrice = testInfo?.price || 0;

      const current = testCountMap.get(code) || {
        count: 0,
        totalCharge: 0,
        name: testName,
      };
      testCountMap.set(code, {
        count: current.count + 1,
        totalCharge: current.totalCharge + testPrice,
        name: testName,
      });
    });
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(COLORS.primary);
  doc.text("Individual Tests Breakdown", margin, currentY);
  currentY += 5;

  // Sort by count descending
  const sortedTests = Array.from(testCountMap.entries()).sort(
    (a, b) => b[1].count - a[1].count
  );

  // Catalogue prices are pre-discount charges, not recognized net revenue.
  const individualTestChargesTotal = sortedTests.reduce(
    (sum, [, stats]) => sum + stats.totalCharge,
    0
  );
  const totalTestCount = sortedTests.reduce(
    (sum, [, stats]) => sum + stats.count,
    0
  );

  autoTable(doc, {
    startY: currentY,
    head: [["Test Name", "Times Conducted", "Total Charge (BDT)"]],
    body: [
      ...sortedTests.map(([code, stats]) => [
        stats.name,
        stats.count.toString(),
        stats.totalCharge.toLocaleString(),
      ]),
      // Total row at the bottom
      [
        { content: "TOTAL", styles: { fontStyle: "bold" } },
        { content: totalTestCount.toString(), styles: { fontStyle: "bold" } },
        {
          content: individualTestChargesTotal.toLocaleString(),
          styles: { fontStyle: "bold" },
        },
      ],
    ],
    theme: "striped",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: "#fbbf24",
      lineColor: COLORS.primary,
      lineWidth: 0.2,
      fontStyle: "bold",
      fontSize: 9,
    },
    styles: { fontSize: 9 },
    margin: { left: margin, right: margin },
  });

  currentY = getLastTableFinalY(doc) + 10;

  // ═══════════════════════════════════════════════════════════════
  // DOCTOR-WISE BREAKDOWN
  // ═══════════════════════════════════════════════════════════════

  const doctorMap = new Map<string, { count: number; revenue: number }>();
  data.forEach((item) => {
    const doctor = item.orderedBy || "Self";
    const current = doctorMap.get(doctor) || { count: 0, revenue: 0 };
    doctorMap.set(doctor, {
      count: current.count + 1,
      revenue: current.revenue + (item.grandTotal || 0),
    });
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(COLORS.primary);
  doc.text("Doctor-wise Breakdown", margin, currentY);
  currentY += 5;

  autoTable(doc, {
    startY: currentY,
    head: [["Doctor", "Tests", "Net Revenue (BDT)"]],
    body: Array.from(doctorMap.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .map(([name, stats]) => [
        name,
        stats.count.toString(),
        stats.revenue.toLocaleString(),
      ]),
    theme: "striped",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: "#fbbf24",
      lineColor: COLORS.primary,
      lineWidth: 0.2,
      fontStyle: "bold",
      fontSize: 9,
    },
    styles: { fontSize: 9 },
    margin: { left: margin, right: margin },
  });

  // ═══════════════════════════════════════════════════════════════
  // DETAILED PATIENT LIST (for detailed report)
  // ═══════════════════════════════════════════════════════════════

  if (type === "detailed") {
    currentY = getLastTableFinalY(doc) + 15;

    // Check if we need a new page
    if (currentY > doc.internal.pageSize.height - 60) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(COLORS.primary);
    doc.text("Detailed Test Records", margin, currentY);
    currentY += 3;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(COLORS.text);
    doc.text(`Total: ${data.length} record(s)`, margin, currentY + 4);
    currentY += 8;

    autoTable(doc, {
      startY: currentY,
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
      body: data.map((item, index) => [
        (index + 1).toString(),
        item.testNumber || "",
        formatBDT(item.testDate, "dd/MM/yy"),
        item.orderedBy || "Self",
        item.patientFullName || "",
        extractTestNames(item.testResults).length > 0
          ? extractTestNames(item.testResults).join(", ")
          : item.testCategory || "",
        item.createdByName || "Unknown",
        item.isCompleted ? "Completed" : "Pending",
        (item.grandTotal || 0).toLocaleString(),
        (item.paidAmount || 0).toLocaleString(),
        (item.dueAmount || 0).toLocaleString(),
      ]),
      theme: "striped",
      headStyles: {
        fillColor: COLORS.primary,
        textColor: "#fbbf24",
        lineColor: COLORS.primary,
        lineWidth: 0.2,
        fontSize: 7,
        cellPadding: 2,
        fontStyle: "bold",
      },
      styles: {
        fontSize: 7,
        cellPadding: 2,
        textColor: COLORS.text,
        fontStyle: "bold",
        overflow: "linebreak",
        cellWidth: "wrap",
      },
      columnStyles: {
        0: { cellWidth: 7 },
        1: { cellWidth: 17 },
        2: { cellWidth: 12 },
        3: { cellWidth: 15 },
        4: { cellWidth: 24 },
        5: { cellWidth: 29 },
        6: { cellWidth: 22 },
        7: { cellWidth: 17 },
        8: { cellWidth: 13, halign: "right" },
        9: { cellWidth: 12, halign: "right" },
        10: { cellWidth: 12, halign: "right" },
      },
      margin: { left: margin, right: margin },
      didDrawPage: () => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(COLORS.text);
        doc.text(
          `${COMPANY_INFO.name} - Detailed Pathology Report`,
          margin,
          10
        );
      },
    });

    // Summary totals at bottom
    const finalY = getLastTableFinalY(doc) + 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(COLORS.primary);
    doc.text(
      `Total: ${totalRevenue.toLocaleString()}  |  Collected: ${totalCollected.toLocaleString()}  |  Due: ${totalDue.toLocaleString()}`,
      pageWidth - margin,
      finalY,
      { align: "right" }
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // FOOTER ON ALL PAGES
  // ═══════════════════════════════════════════════════════════════

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(COLORS.text);
    const footerDate = formatBDT(new Date(), "PPpp");
    doc.text(
      `Generated on ${footerDate} - Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.height - 8,
      { align: "center" }
    );
  }

  return doc;
}
