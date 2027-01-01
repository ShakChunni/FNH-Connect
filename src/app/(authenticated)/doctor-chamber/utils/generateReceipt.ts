import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawFields, drawLetterhead, loadLogo, type PdfField } from "@/lib/pdf/page";
import { buildReceipt, money } from "@/lib/pdf/receipt";
import { printPdf } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import type { DoctorChamberVisitRecord } from "../types";

const FORM_MARGIN = 15;

const visitedAt = (data: DoctorChamberVisitRecord) =>
  formatBDT(data.visitDate, "d MMM yyyy, hh:mm a");

const discountLabel = (data: DoctorChamberVisitRecord) =>
  data.discountType === "percentage" && data.discountValue !== null
    ? `Discount (${data.discountValue}%)`
    : "Discount";

function patientFields(data: DoctorChamberVisitRecord): PdfField[] {
  return [
    { label: "Patient", value: data.patientFullName, prominent: true },
    { label: "Mobile", value: data.patientPhoneNumber },
    { label: "Gender", value: data.patientGender },
    { label: "Doctor", value: data.doctorName },
    { label: "Department", value: data.departmentName },
    { label: "Date of birth", value: data.patientDateOfBirth },
    { label: "Address", value: data.patientAddress, span: 3 },
  ];
}

const chargeItems = (data: DoctorChamberVisitRecord) => [
  ...data.tests.map((test) => ({ name: test.name, amount: test.amount })),
  ...(data.ultrasoundCharge > 0
    ? [{ name: data.ultrasoundName, amount: data.ultrasoundCharge }]
    : []),
  { name: "Chamber visit charge", amount: data.visitingCharge },
  ...data.fees.map((fee) => ({ name: fee.feeName, amount: fee.amount })),
];

const formMoney = (value: number) =>
  `BDT ${value.toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** One A4 page: the compact top, then the consultation, charges and notes. */
async function buildDoctorChamberForm(data: DoctorChamberVisitRecord, printedBy = "Staff") {
  const doc = new jsPDF();
  let y = drawLetterhead(doc, {
    brand: "fnh",
    logo: await loadLogo("fnh"),
    title: "DR SUFIA KHATUN PRIVATE CHAMBER FORM",
    details: [`#${data.visitNumber}`, visitedAt(data)],
    margin: FORM_MARGIN,
  });
  // The doctor and department are printed under "Consultation details".
  y = drawFields(
    doc,
    patientFields(data)
      .filter(({ label }) => label !== "Doctor" && label !== "Department")
      .map((field) => (field.label === "Address" ? { ...field, span: 2 } : field)),
    y,
    FORM_MARGIN,
  );
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor("#020617");
  doc.text("Consultation details", FORM_MARGIN, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor("#111827");
  doc.text(`Consulting doctor: ${data.doctorName}`, FORM_MARGIN, y + 9);
  doc.text(`Department: ${data.departmentName}`, FORM_MARGIN, y + 14);
  y += 21;

  const rows = [
    ...chargeItems(data).map(({ name, amount }) => [name, formMoney(amount)]),
    ["Subtotal", formMoney(data.subtotal)],
    ...(data.discountAmount > 0
      ? [[discountLabel(data), `- ${formMoney(data.discountAmount)}`]]
      : []),
  ];
  autoTable(doc, {
    startY: y,
    head: [["No.", "Service / charge", "Amount"]],
    body: rows.map(([name, amount], index) => [index + 1, name, amount]),
    foot: [["", "Total", formMoney(data.totalAmount)]],
    theme: "grid",
    margin: { left: FORM_MARGIN, right: FORM_MARGIN },
    styles: { font: "helvetica", fontSize: 9, textColor: "#111827" },
    headStyles: { fillColor: "#020617", textColor: "#ffffff" },
    footStyles: { fillColor: "#f8fafc", textColor: "#020617", fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 18 }, 2: { halign: "right", cellWidth: 35 } },
  });

  y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Report remarks / notes", FORM_MARGIN, y);
  doc.setFont("helvetica", "normal");
  doc.text(doc.splitTextToSize(data.notes || "No remarks recorded.", 180), FORM_MARGIN, y + 6);

  doc.setDrawColor("#cbd5e1");
  doc.line(FORM_MARGIN, 270, 195, 270);
  doc.setFontSize(8);
  doc.setTextColor("#475569");
  doc.text(`Prepared by: ${printedBy}`, FORM_MARGIN, 276);
  doc.text(`Generated: ${new Date().toLocaleString("en-BD")}`, FORM_MARGIN, 281);
  doc.text("This chamber form records the visit and listed services.", FORM_MARGIN, 286);
  return doc;
}

const buildDoctorChamberReceipt = (data: DoctorChamberVisitRecord, printedBy = "Staff") =>
  buildReceipt({
    brand: "fnh",
    title: "DOCTOR CHAMBER RECEIPT",
    number: `#${data.visitNumber}`,
    date: visitedAt(data),
    fields: patientFields(data),
    sections: [
      {
        heading: "Service / charge",
        valueHeading: "BDT",
        items: chargeItems(data).map(({ name, amount }) => ({ name, value: money(amount) })),
      },
    ],
    totals: [
      { label: "Subtotal", value: money(data.subtotal) },
      ...(data.discountAmount > 0
        ? [{ label: discountLabel(data), value: `- ${money(data.discountAmount)}` }]
        : []),
      { label: "Total (BDT)", value: money(data.totalAmount), strong: true },
    ],
    staff: `Printed by ${printedBy}`,
  });

export function generateDoctorChamberForm(data: DoctorChamberVisitRecord, printedBy: string) {
  return printPdf("Doctor chamber form", () => buildDoctorChamberForm(data, printedBy));
}

export function generateDoctorChamberReceipt(data: DoctorChamberVisitRecord, printedBy: string) {
  return printPdf("Doctor chamber receipt", () => buildDoctorChamberReceipt(data, printedBy));
}

export async function downloadDoctorChamberForm(data: DoctorChamberVisitRecord, printedBy: string) {
  (await buildDoctorChamberForm(data, printedBy)).save(`${data.visitNumber}-chamber-form.pdf`);
}

export async function downloadDoctorChamberReceipt(data: DoctorChamberVisitRecord, printedBy: string) {
  (await buildDoctorChamberReceipt(data, printedBy)).save(`${data.visitNumber}-receipt.pdf`);
}
