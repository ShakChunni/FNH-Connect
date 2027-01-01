import { money } from "@/lib/pdf/receipt";
import { PdfReport, sumOf } from "@/lib/pdf/report";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import type { DoctorChamberVisitRecord } from "../types";

const testTotal = (visit: DoctorChamberVisitRecord) =>
  visit.ultrasoundCharge + sumOf(visit.tests, (test) => test.amount);
const extraTotal = (visit: DoctorChamberVisitRecord) => sumOf(visit.fees, (fee) => fee.amount);

function testNames(visit: DoctorChamberVisitRecord): string {
  if (visit.tests.length > 0) return visit.tests.map((test) => test.name).join("; ");
  return visit.ultrasoundCharge > 0 ? visit.ultrasoundName : "None";
}

export function generateDoctorChamberReport(
  data: DoctorChamberVisitRecord[],
  type: "summary" | "detailed",
  period: string,
  preview?: PrintPreview,
) {
  return printPdf("Doctor chamber report", () => buildDoctorChamberReport(data, type, period), preview);
}

async function buildDoctorChamberReport(
  data: DoctorChamberVisitRecord[],
  type: "summary" | "detailed",
  period: string,
) {
  const title = type === "summary" ? "Chamber Summary Report" : "Detailed Chamber Report";
  const report = await PdfReport.start({
    brand: "fnh",
    title,
    details: [period, "Dr Sufia Khatun private chamber"],
    orientation: type === "detailed" ? "landscape" : "portrait",
  });

  const tests = money(sumOf(data, testTotal));
  const visiting = money(sumOf(data, (visit) => visit.visitingCharge));
  const extra = money(sumOf(data, extraTotal));
  const subtotal = money(sumOf(data, (visit) => visit.subtotal));
  const discount = money(sumOf(data, (visit) => visit.discountAmount));
  const total = money(sumOf(data, (visit) => visit.totalAmount));

  report.stats([
    { label: "Visits", value: data.length },
    { label: "Selected Tests", value: `BDT ${tests}` },
    { label: "Visit Charge", value: `BDT ${visiting}` },
    { label: "Extra Charges", value: `BDT ${extra}` },
    { label: "Subtotal", value: `BDT ${subtotal}` },
    { label: "Discount", value: `BDT ${discount}` },
    { label: "Total", value: `BDT ${total}` },
  ]);

  const empty = "No chamber visits found for the selected filters.";
  if (type === "summary") {
    report.table("Visits (BDT)", {
      wide: true,
      empty,
      head: [["No.", "Visit No.", "Date", "Patient", "Doctor", "Subtotal", "Discount", "Total"]],
      body: data.map((visit, index) => [
        index + 1,
        visit.visitNumber,
        formatBDT(visit.visitDate, "dd/MM/yy"),
        visit.patientFullName,
        visit.doctorName,
        money(visit.subtotal),
        money(visit.discountAmount),
        money(visit.totalAmount),
      ]),
      foot: [[{ content: "TOTAL", colSpan: 5 }, subtotal, discount, total]],
      bold: [3],
    });
  } else {
    report.table("Visits (BDT)", {
      wide: true,
      empty,
      head: [
        [
          "No.",
          "Visit No.",
          "Date",
          "Patient",
          "Phone",
          "Selected tests",
          "Tests",
          "Visit",
          "Extra",
          "Subtotal",
          "Discount",
          "Total",
        ],
      ],
      body: data.map((visit, index) => [
        index + 1,
        visit.visitNumber,
        formatBDT(visit.visitDate, "dd/MM/yy h:mm a"),
        visit.patientFullName,
        visit.patientPhoneNumber || "N/A",
        testNames(visit),
        money(testTotal(visit)),
        money(visit.visitingCharge),
        money(extraTotal(visit)),
        money(visit.subtotal),
        money(visit.discountAmount),
        money(visit.totalAmount),
      ]),
      foot: [[{ content: "TOTAL", colSpan: 6 }, tests, visiting, extra, subtotal, discount, total]],
      wrap: [5],
      bold: [3],
    });
  }

  const doc = report.finish(`Feroza Nursing Home - ${title}`);
  doc.setProperties({ title: `Dr Sufia Khatun - ${type} report` });
  return doc;
}
