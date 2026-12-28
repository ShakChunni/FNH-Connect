import type { PathologyPatientData } from "../../types";
import { formatBDT } from "@/lib/timezone";

export function formatPatientAmount(amount: number): string {
  return `৳${amount.toLocaleString("en-BD")}`;
}

export function formatPatientDate(dateStr: string | null): string {
  if (!dateStr) return "N/A";
  return formatBDT(dateStr, "MMM dd, yyyy");
}

export interface TableHeader {
  key: string;
  label: string;
}

export function getTableHeaders(): TableHeader[] {
  return [
    { key: "id", label: "#" },
    { key: "actions", label: "Actions" },
    { key: "patientFullName", label: "Patient Name" },
    { key: "testNumber", label: "Test Number" },
    { key: "testDate", label: "Test Date" },
    { key: "mobileNumber", label: "Mobile" },
    { key: "grandTotal", label: "Total" },
    { key: "paidAmount", label: "Paid" },
    { key: "dueAmount", label: "Due" },
    { key: "isCompleted", label: "Status" },
  ];
}
