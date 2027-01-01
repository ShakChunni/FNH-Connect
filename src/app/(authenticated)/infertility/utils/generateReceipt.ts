import { buildReceipt, money } from "@/lib/pdf/receipt";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { PATHOLOGY_TESTS } from "../../pathology/constants/pathologyTests";
import { InfertilityTestData } from "../types";

export function generateInfertilityTestReceipt(
  data: InfertilityTestData,
  printedBy: string = "Staff",
  preview?: PrintPreview,
) {
  return printPdf("HSI investigation receipt", () => buildInfertilityTestReceipt(data, printedBy), preview);
}

const ageAndGender = (age: number | null | undefined, gender: string | null | undefined) =>
  `${age != null ? `${age} Y` : "N/A"} / ${gender || "N/A"}`;

async function buildInfertilityTestReceipt(
  data: InfertilityTestData,
  printedBy: string = "Staff",
) {
  // Derive the printed balance from the authoritative total and paid values.
  // The denormalized dueAmount field may be stale on older records.
  const due = Math.max(0, Number(data.grandTotal) - Number(data.paidAmount));
  const discount = Number(data.discountAmount ?? 0);
  const isPatient = data.subjectType === "PATIENT";
  const doc = await buildReceipt({
    brand: "hsi",
    title: "INVESTIGATION INVOICE",
    number: `#${data.testNumber}`,
    date: formatBDT(data.testDate, "d MMM yyyy, hh:mm a"),
    fields: [
      {
        label: "Subject",
        prominent: true,
        value: data.subjectName ? `${data.subjectName} (${data.subjectLabel})` : data.subjectLabel,
      },
      {
        label: "Subject Age",
        value: isPatient
          ? ageAndGender(data.patientAge, data.patientGender)
          : ageAndGender(data.guardianAge, data.guardianGender),
      },
      { label: "Case #", value: data.caseNumber },
      { label: "Patient", value: data.patientFullName, prominent: true },
      { label: "Patient Age", value: ageAndGender(data.patientAge, data.patientGender) },
      { label: "Mobile", value: data.mobileNumber },
      { label: "Ordered By", value: data.orderedBy || "Self", span: 3 },
    ],
    sections: [
      {
        heading: "Investigation",
        valueHeading: "BDT",
        items: data.selectedTests.map((nameOrCode: string) => {
          const test = PATHOLOGY_TESTS.find((item) => item.name === nameOrCode || item.code === nameOrCode);
          return { name: test?.name ?? nameOrCode, value: test ? money(test.price) : "-" };
        }),
      },
    ],
    totals: [
      { label: "Sub Total", value: money(Number(data.testCharge)) },
      ...(discount > 0 ? [{ label: "Discount", value: `- ${money(discount)}` }] : []),
      { label: "Net Total (BDT)", value: money(Number(data.grandTotal)), strong: true },
      { label: "Paid", value: money(Number(data.paidAmount)) },
      ...(due > 0 ? [{ label: "Due", value: money(due), strong: true }] : []),
    ],
    due,
    remarks: data.remarks,
    staff: `Collected by ${data.createdByName?.trim() || "Unknown"}  |  Printed by ${printedBy}`,
  });
  doc.autoPrint();
  return doc;
}
