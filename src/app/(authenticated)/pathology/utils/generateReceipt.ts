import { buildReceipt, money } from "@/lib/pdf/receipt";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { PATHOLOGY_TESTS } from "../constants/pathologyTests";
import { PathologyPatientData } from "../types";

export function generatePathologyReceipt(
  data: PathologyPatientData,
  printedBy: string = "Staff",
  preview?: PrintPreview,
) {
  return printPdf("Pathology receipt", () => buildPathologyReceipt(data, printedBy), preview);
}

function patientAge(data: PathologyPatientData): string {
  if (data.patientAge) return `${data.patientAge} Y`;
  const birth = data.patientDOB ? new Date(data.patientDOB).getTime() : NaN;
  if (Number.isNaN(birth)) return "N/A";
  return `${Math.abs(new Date(Date.now() - birth).getUTCFullYear() - 1970)} Y`;
}

async function buildPathologyReceipt(data: PathologyPatientData, printedBy: string) {
  const consultant = data.orderedBy?.trim();
  const discount = data.discountAmount ?? 0;
  const doc = await buildReceipt({
    brand: "fnh",
    title: "PATHOLOGY RECEIPT",
    number: `#${data.testNumber}`,
    date: formatBDT(data.testDate, "d MMM yyyy, hh:mm a"),
    fields: [
      { label: "Patient", value: data.patientFullName, prominent: true },
      { label: "Mobile", value: data.mobileNumber },
      { label: "Age / Gender", value: `${patientAge(data)} / ${data.patientGender || "N/A"}` },
      { label: "Consultant", value: !consultant || consultant.toLowerCase() === "self" ? "Self" : consultant },
      { label: "Address", value: data.address, span: 2 },
    ],
    sections: [
      {
        heading: "Test",
        valueHeading: "BDT",
        items: (data.testResults?.tests ?? []).map((codeOrName: string) => {
          const test =
            PATHOLOGY_TESTS.find((item) => item.code === codeOrName) ||
            PATHOLOGY_TESTS.find((item) => item.name === codeOrName);
          return { name: test?.name ?? codeOrName, value: test ? money(test.price) : "-" };
        }),
      },
    ],
    totals: [
      { label: "Sub Total", value: money(data.testCharge) },
      ...(discount > 0 ? [{ label: "Discount", value: `- ${money(discount)}` }] : []),
      { label: "Net Total (BDT)", value: money(data.grandTotal), strong: true },
      { label: "Paid", value: money(data.paidAmount) },
      ...(data.dueAmount > 0 ? [{ label: "Due", value: money(data.dueAmount), strong: true }] : []),
    ],
    due: Math.max(0, data.dueAmount),
    remarks: data.remarks,
    staff: `Created by ${data.createdByName?.trim() || "Unknown"}  |  Printed by ${printedBy}`,
  });
  doc.autoPrint();
  return doc;
}
