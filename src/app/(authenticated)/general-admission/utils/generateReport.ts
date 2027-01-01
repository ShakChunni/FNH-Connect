import { splitAdmissionPayment } from "@/lib/admissionCollection";
import { money } from "@/lib/pdf/receipt";
import { groupRows, percent, PdfReport, reportPeriodLabel, sumOf } from "@/lib/pdf/report";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { AdmissionPatientData } from "../types";

interface ReportFilters {
  dateRange?: string;
  startDate?: Date | null;
  endDate?: Date | null;
  department?: string;
  doctor?: string;
  status?: string;
}

export function generateAdmissionsReport(
  data: AdmissionPatientData[],
  type: "summary" | "detailed",
  filters?: ReportFilters,
  preview?: PrintPreview,
) {
  return printPdf("Admissions report", () => buildAdmissionsReport(data, type, filters), preview);
}

async function buildAdmissionsReport(
  data: AdmissionPatientData[],
  type: "summary" | "detailed",
  filters?: ReportFilters,
) {
  const title = type === "summary" ? "Admissions Summary Report" : "Detailed Admissions Report";
  const report = await PdfReport.start({
    brand: "fnh",
    title,
    details: [reportPeriodLabel(filters), `${data.length} patient(s)`],
  });

  const totalsOf = (rows: AdmissionPatientData[]) => ({
    revenue: sumOf(rows, (row) => row.grandTotal),
    admissionFees: sumOf(rows, (row) => splitAdmissionPayment(row).admissionFee),
    discharge: sumOf(rows, (row) => splitAdmissionPayment(row).discharge),
    collected: sumOf(rows, (row) => row.paidAmount),
    due: sumOf(rows, (row) => row.dueAmount),
  });
  const totals = totalsOf(data);
  const withStatus = (status: string) => data.filter((row) => row.status === status).length;

  report.stats([
    { label: "Total Patients", value: data.length },
    { label: "Currently Admitted", value: withStatus("Admitted") },
    { label: "Under Treatment", value: withStatus("Under Treatment") },
    { label: "Discharged", value: withStatus("Discharged") },
    { label: "Admission Fees Collected", value: `BDT ${money(totals.admissionFees)}` },
    { label: "Discharge Collected", value: `BDT ${money(totals.discharge)}` },
    { label: "Total Collected", value: `BDT ${money(totals.collected)}` },
    { label: "Outstanding Due", value: `BDT ${money(totals.due)}` },
    { label: "Total Revenue", value: `BDT ${money(totals.revenue)}` },
    { label: "Collection Rate", value: percent(totals.collected, totals.revenue) },
  ]);

  report.table("Status Breakdown", {
    head: [["Status", "Count", "Percentage"]],
    body: groupRows(data, (row) => row.status).map(([status, rows]) => [
      status,
      rows.length,
      percent(rows.length, data.length),
    ]),
    tableWidth: 95,
  });

  report.table("Department-wise Breakdown (BDT)", {
    head: [["Department", "Patients", "Revenue", "Admission Fees", "Discharge", "Collected", "Due"]],
    body: [
      ...groupRows(data, (row) => row.departmentName || "General").map(([name, rows]) => {
        const sums = totalsOf(rows);
        return [
          name,
          rows.length,
          money(sums.revenue),
          money(sums.admissionFees),
          money(sums.discharge),
          money(sums.collected),
          money(sums.due),
        ];
      }),
      [
        "TOTAL",
        data.length,
        money(totals.revenue),
        money(totals.admissionFees),
        money(totals.discharge),
        money(totals.collected),
        money(totals.due),
      ],
    ],
    strongRows: [new Set(data.map((row) => row.departmentName || "General")).size],
  });

  report.table("Doctor-wise Breakdown", {
    head: [["Doctor", "Patients", "Revenue (BDT)"]],
    body: groupRows(data, (row) => row.doctorName || "Unknown")
      .sort((a, b) => b[1].length - a[1].length)
      .map(([name, rows]) => [name, rows.length, money(sumOf(rows, (row) => row.grandTotal))]),
  });

  if (type === "detailed") {
    report.table("Detailed Patient Records (BDT)", {
      wide: true,
      head: [
        [
          "#",
          "Adm. No.",
          "Date",
          "Patient",
          "Doctor",
          "Department",
          "Created By",
          "Status",
          "Total",
          "Adm. Fee",
          "Discharge",
          "Paid",
          "Due",
        ],
      ],
      body: data.map((row, index) => {
        const collected = splitAdmissionPayment(row);
        return [
          index + 1,
          row.admissionNumber || "",
          formatBDT(row.dateAdmitted, "dd/MM/yy"),
          row.patientFullName || "",
          row.doctorName || "Self",
          row.departmentName || "",
          row.createdByName || "Unknown",
          row.status || "",
          money(row.grandTotal),
          money(collected.admissionFee),
          money(collected.discharge),
          money(row.paidAmount),
          money(row.dueAmount),
        ];
      }),
      foot: [
        [
          { content: "TOTAL", colSpan: 8 },
          money(totals.revenue),
          money(totals.admissionFees),
          money(totals.discharge),
          money(totals.collected),
          money(totals.due),
        ],
      ],
      bold: [3],
    });
  }

  return report.finish(`Feroza Nursing Home - ${title}`);
}
