import jsPDF, { GState } from "jspdf";
import { splitAdmissionPayment } from "@/lib/admissionCollection";
import {
  drawFields,
  drawLetterhead,
  INK,
  loadLogo,
  type PdfField,
} from "@/lib/pdf/page";
import { buildReceipt, money, type ReceiptItem } from "@/lib/pdf/receipt";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { AdmissionPatientData } from "../types";

const FORM_MARGIN = 15;

const creatorName = (data: AdmissionPatientData) => data.createdByName?.trim() || "Unknown";

const admittedAt = (data: AdmissionPatientData) =>
  formatBDT(data.dateAdmitted, "d MMM yyyy, hh:mm a");

function patientFields(data: AdmissionPatientData): PdfField[] {
  const age = data.patientAge ? `${data.patientAge} Y` : "N/A";
  const ward = data.ward || "N/A";
  return [
    { label: "Patient", value: data.patientFullName, prominent: true },
    { label: "Mobile", value: data.patientPhone },
    { label: "Age / Gender", value: `${age} / ${data.patientGender}` },
    { label: "Guardian", value: data.guardianName },
    { label: "Department", value: data.departmentName },
    { label: "Ward", value: data.seatNumber ? `${ward} (Seat: ${data.seatNumber})` : ward },
    { label: "Consultant", value: data.doctorName },
    { label: "Address", value: data.patientAddress, span: 2 },
    { label: "Chief Complaint", value: data.chiefComplaint, span: 3 },
  ];
}

/** One A4 page with the patient's details on top and the Rx area to write in below. */
export function generateAdmissionReceipt(
  data: AdmissionPatientData,
  printedBy: string = "Staff",
  preview?: PrintPreview,
) {
  return printPdf("Admission receipt", () => buildAdmissionForm(data), preview);
}

async function buildAdmissionForm(data: AdmissionPatientData) {
  const doc = new jsPDF();
  const { width, height } = doc.internal.pageSize;
  const logo = await loadLogo("fnh");

  if (logo) {
    doc.saveGraphicsState();
    doc.setGState(new GState({ opacity: 0.04 }));
    doc.addImage(logo, "PNG", width / 2 - 50, height * 0.7 - 50, 100, 100);
    doc.restoreGraphicsState();
  }

  let y = drawLetterhead(doc, {
    brand: "fnh",
    logo,
    title: "ADMISSION FORM",
    details: [`#${data.admissionNumber}`, admittedAt(data)],
    margin: FORM_MARGIN,
  });
  y = drawFields(doc, patientFields(data), y, FORM_MARGIN);
  doc.setDrawColor(INK);
  doc.setLineWidth(0.3);
  doc.line(FORM_MARGIN, y, width - FORM_MARGIN, y);
  y += 6;

  const divider = FORM_MARGIN + (width - FORM_MARGIN * 2) * 0.35;
  doc.setDrawColor("#cbd5e1");
  doc.setLineWidth(0.5);
  doc.line(divider, y, divider, height - 40);
  doc.setFont("times", "italic");
  doc.setFontSize(20);
  doc.setTextColor(INK);
  doc.text("Rx", divider + 5, y + 12);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("Admitted By", FORM_MARGIN, height - 33);
  doc.setFontSize(9);
  doc.text(creatorName(data), FORM_MARGIN, height - 28);
  doc.setFontSize(7);
  doc.text(
    `Printed on: ${formatBDT(new Date(), "d MMM yyyy, h:mm a")}`,
    FORM_MARGIN,
    height - 23,
  );
  doc.text("NB: This is a computer generated admission form.", width / 2, height - 10, {
    align: "center",
  });
  doc.text("Thank you for choosing Feroza Nursing Home", width / 2, height - 6, {
    align: "center",
  });

  doc.autoPrint();
  return doc;
}

/** The full bill with every charge. */
export function generateAdmissionInvoice(
  data: AdmissionPatientData,
  printedBy: string = "Staff",
  preview?: PrintPreview,
) {
  return printPdf("Admission invoice", () => buildAdmissionInvoice(data, printedBy), preview);
}

function chargeItems(data: AdmissionPatientData, inventoryOnly: boolean): ReceiptItem[] {
  const charges = [
    { name: "Admission Fee", amount: data.admissionFee },
    { name: "Service Charge", amount: data.serviceCharge },
    { name: "Room / Seat Rent", amount: data.seatRent },
    { name: "OT Charge", amount: data.otCharge },
    { name: "Doctor Charge", amount: data.doctorCharge || 0 },
    { name: "Surgeon Charge", amount: data.surgeonCharge || 0 },
    { name: "Anesthesia Fee", amount: data.anesthesiaFee || 0 },
    { name: "Assistant Doctor Fee", amount: data.assistantDoctorFee || 0 },
  ];

  if (!inventoryOnly && data.medicineChargeItems?.length) {
    for (const item of data.medicineChargeItems) {
      const requested = item.requestedMedicineName?.trim();
      const wasSwapped =
        requested && requested.toLowerCase() !== item.medicineName.trim().toLowerCase();
      charges.push({
        name:
          `Medicine - ${item.medicineName} (${item.operationName}, Qty ${item.quantity} x ${money(item.unitPrice)})` +
          (wasSwapped ? `\nRequested: ${requested}` : ""),
        amount: item.totalAmount,
      });
    }
  } else if (!inventoryOnly && data.medicineCharge > 0) {
    charges.push({ name: "Medicine Charge", amount: data.medicineCharge });
  }
  charges.push({ name: "Other Charges", amount: data.otherCharges });

  return charges
    .filter((charge) => charge.amount > 0)
    .map((charge) => ({ name: charge.name, value: money(charge.amount) }));
}

async function buildAdmissionInvoice(data: AdmissionPatientData, printedBy: string) {
  // Medicines that only leave the stock are listed by quantity, never as money.
  const inventoryOnly = data.medicineBillingEnabled === false;
  const discount = data.discountAmount ?? 0;
  const collected = splitAdmissionPayment(data);

  const doc = await buildReceipt({
    brand: "fnh",
    title: "INVOICE",
    number: `#${data.admissionNumber}`,
    date: admittedAt(data),
    fields: patientFields(data),
    sections: [
      { heading: "Description", valueHeading: "BDT", items: chargeItems(data, inventoryOnly) },
      {
        heading: "Medicines dispensed (stock only, not billed)",
        valueHeading: "Quantity",
        items: inventoryOnly
          ? (data.medicineChargeItems ?? []).map((item) => ({
              name: item.requestedMedicineName?.trim()
                ? `${item.medicineName} (req. ${item.requestedMedicineName})`
                : item.medicineName,
              value: String(item.quantity),
            }))
          : [],
      },
    ],
    totals: [
      { label: "Sub Total", value: money(data.totalAmount) },
      ...(discount > 0
        ? [
            {
              label: `Discount${data.discountType === "percentage" ? ` (${data.discountValue}%)` : ""}`,
              value: `- ${money(discount)}`,
            },
          ]
        : []),
      { label: "Grand Total (BDT)", value: money(data.grandTotal), strong: true },
      ...(collected.discharge > 0
        ? [
            { label: "Admission fee paid", value: money(collected.admissionFee) },
            { label: "Discharge paid", value: money(collected.discharge) },
          ]
        : []),
      { label: "Total Paid", value: money(data.paidAmount), strong: collected.discharge > 0 },
      ...(data.dueAmount > 0 ? [{ label: "Due", value: money(data.dueAmount), strong: true }] : []),
    ],
    due: Math.max(0, data.dueAmount),
    stamp: data.status === "Canceled" ? "CANCELED" : undefined,
    remarks: data.remarks,
    staff: `Admitted by ${creatorName(data)}  |  Printed by ${printedBy}`,
  });
  doc.autoPrint();
  return doc;
}
