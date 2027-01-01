import { money } from "@/lib/pdf/receipt";
import { PdfReport, sideBySide, sumOf } from "@/lib/pdf/report";
import { printPdf, type PrintPreview } from "@/lib/printPreview";
import { formatBDT } from "@/lib/timezone";
import { InfertilityPatientData } from "../types";

const YEAR_MS = 1000 * 60 * 60 * 24 * 365.25;

function ageInYears(age: number | null | undefined, birthDate: string | null | undefined): string {
  if (age) return `${age} Years`;
  if (!birthDate) return "N/A";
  return `${Math.floor((Date.now() - new Date(birthDate).getTime()) / YEAR_MS)} Years`;
}

const whole = (value: number): string => `BDT ${money(Math.round(value))}`;
const years = (value: number | null | undefined) => (value ? `${value} Year(s)` : "N/A");

/**
 * Generate a comprehensive infertility patient report
 */
export function generateInfertilityReport(
  data: InfertilityPatientData,
  printedBy: string = "Staff",
  preview?: PrintPreview,
) {
  return printPdf("HSI patient report", () => buildInfertilityReport(data, printedBy), preview);
}

async function buildInfertilityReport(
  data: InfertilityPatientData,
  printedBy: string = "Staff",
) {
  const report = await PdfReport.start({
    brand: "hsi",
    title: "Case Report",
    details: [
      `#${data.caseNumber || `INF-${data.id}`}`,
      formatBDT(new Date(), "d MMM yyyy, hh:mm a"),
    ],
  });

  report.fields(
    [
      { label: "Name", value: data.patientFullName },
      { label: "Age", value: ageInYears(data.patientAge, data.patientDOB) },
      { label: "Gender", value: data.patientGender },
      { label: "Mobile", value: data.mobileNumber },
      { label: "Blood Group", value: data.bloodGroup },
      { label: "Occupation", value: data.patientOccupation },
      { label: "Address", value: data.address, span: 3 },
    ],
    "Patient Information",
  );

  report.fields(
    [
      { label: "Name", value: data.husbandName },
      { label: "Age", value: ageInYears(data.husbandAge, data.husbandDOB) },
      { label: "Contact", value: data.husbandPhone },
      { label: "Occupation", value: data.husbandOccupation, span: 3 },
    ],
    "Spouse / Partner Information",
  );

  report.fields(
    [
      { label: "Years Married", value: years(data.yearsMarried) },
      { label: "Years Trying", value: years(data.yearsTrying) },
      { label: "Type", value: data.infertilityType },
      { label: "Gravida (G)", value: data.gravida },
      { label: "Para (P)", value: data.para },
      { label: "Referral", value: data.referralSource || "Self" },
    ],
    "Fertility Assessment",
  );

  report.fields(
    [
      { label: "Weight", value: data.weight ? `${data.weight} kg` : "N/A" },
      { label: "Height", value: data.height ? `${data.height} cm` : "N/A" },
      { label: "BMI", value: data.bmi ? data.bmi.toFixed(1) : "N/A" },
      { label: "Blood Pressure", value: data.bloodPressure, span: 3 },
    ],
    "Physical Assessment",
  );

  const finance = data.financialSummary;
  if (finance) {
    report.fields(
      [
        { label: "Investigations", value: finance.investigationCount },
        { label: "Gross", value: whole(finance.grossAmount) },
        { label: "Discount", value: whole(finance.discountAmount) },
        { label: "Net", value: whole(finance.netAmount) },
        { label: "Collected", value: whole(finance.paidAmount) },
        { label: "Due", value: whole(finance.dueAmount) },
      ],
      "Investigation Financial Summary",
    );
  }

  const tests = data.testBreakdown ?? [];
  if (tests.length > 0) {
    report.table(
      "Individual Tests Breakdown",
      sideBySide(
        ["Investigation Name", "Times"],
        tests.map((test) => [test.name, test.count]),
        ["TOTAL", sumOf(tests, (test) => test.count)],
      ),
    );
  }

  const history = [
    { label: "Chief Complaint", value: data.chiefComplaint },
    { label: "Medical History", value: data.medicalHistory },
    { label: "Surgical History", value: data.surgicalHistory },
    { label: "Menstrual History", value: data.menstrualHistory },
    { label: "Contraceptive History", value: data.contraceptiveHistory },
  ].filter((item) => item.value);
  if (history.length > 0) {
    report.fields(
      history.map((item) => ({ ...item, span: 3 as const })),
      "Complaint and Medical History",
    );
  }

  report.fields(
    [
      { label: "Treatment Plan", value: data.treatmentPlan || "Initial assessment phase", span: 3 },
      { label: "Medications", value: data.medications || "No medications prescribed", span: 3 },
      {
        label: "Next Appointment",
        value: data.nextAppointment
          ? formatBDT(data.nextAppointment, "d MMM yyyy, hh:mm a")
          : "To be scheduled",
        span: 2,
      },
      { label: "Status", value: data.status || "Active" },
    ],
    "Treatment Plan & Medications",
  );

  if (data.notes) {
    report.fields([{ label: "Notes", value: data.notes, span: 3 }], "Clinical Notes");
  }

  if (data.hospitalName) {
    report.fields(
      [
        { label: "Hospital", value: data.hospitalName },
        { label: "Type", value: data.hospitalType },
        { label: "Contact", value: data.hospitalPhone },
        { label: "Address", value: data.hospitalAddress, span: 3 },
      ],
      "Referring Hospital",
    );
  }

  return report.finish(
    `HSI Center - Case Report  |  Collected by ${data.createdByName?.trim() || printedBy}`,
    true,
  );
}
