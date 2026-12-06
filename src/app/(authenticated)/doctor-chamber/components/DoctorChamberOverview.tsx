"use client";

import { FileText, Printer, Stethoscope } from "lucide-react";
import { ClinicalOverviewShell } from "@/components/ui/ClinicalOverviewShell";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { useNotification } from "@/hooks/useNotification";
import { printErrorMessage } from "@/lib/printPreview";
import type { DoctorChamberVisitRecord } from "../types";
import {
  generateDoctorChamberForm,
  generateDoctorChamberReceipt,
} from "../utils/generateReceipt";

interface DoctorChamberOverviewProps {
  visit: DoctorChamberVisitRecord | null;
  isOpen: boolean;
  onClose: () => void;
  printedBy: string;
}

const money = (value: number) =>
  `BDT ${value.toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function DoctorChamberOverview({
  visit,
  isOpen,
  onClose,
  printedBy,
}: DoctorChamberOverviewProps) {
  const { showNotification } = useNotification();
  if (!visit) return null;
  const onPrintError = (error: unknown) => showNotification(printErrorMessage(error), "error");

  const charges = [
    ...visit.tests.map((test) => ({
      name: test.name,
      amount: test.amount,
      fixed: true,
    })),
    ...(visit.ultrasoundCharge > 0
      ? [{ name: visit.ultrasoundName, amount: visit.ultrasoundCharge, fixed: true }]
      : []),
    { name: "Chamber visit charge", amount: visit.visitingCharge, fixed: true },
    ...visit.fees.map((fee) => ({ name: fee.feeName, amount: fee.amount, fixed: false })),
  ];

  return (
    <ClinicalOverviewShell isOpen={isOpen} onClose={onClose} label="Chamber visit overview" compact>
      <ModalHeader
        title="Chamber visit overview"
        icon={Stethoscope}
        iconColor="portal"
        subtitle={`${visit.visitNumber} · ${new Date(visit.visitDate).toLocaleString("en-BD")}`}
        onClose={onClose}
      />

      <div className="clinic-dialog-body flex-1 overflow-y-auto p-3 sm:p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Patient</p><p className="mt-1 text-lg font-bold text-slate-900">{visit.patientFullName}</p><p className="mt-1 text-sm text-slate-600">{visit.patientGender || "Gender not recorded"} · {visit.patientPhoneNumber || "No phone"}</p><p className="mt-2 text-sm text-slate-600">{visit.patientAddress || "No address recorded"}</p></div>
          <div className="rounded-2xl border border-clinic-line bg-clinic-soft p-4"><p className="text-xs font-bold uppercase tracking-wide text-clinic-ink">Consulting doctor</p><p className="mt-1 text-lg font-bold text-slate-900">{visit.doctorName}</p><p className="mt-1 text-sm text-clinic-ink">Private chamber · {visit.departmentName}</p></div>
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="grid grid-cols-[1fr_auto] bg-fnh-navy px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white"><span>Charge</span><span>Amount</span></div>
          {charges.map((charge, index) => <div key={`${charge.name}-${index}`} className="grid grid-cols-[1fr_auto] border-b border-slate-100 px-4 py-3 text-sm last:border-b-0"><span className="text-slate-700">{charge.name}{charge.fixed && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-2xs font-bold text-emerald-700">FIXED</span>}</span><span className="font-semibold text-slate-900 tabular-nums">{money(charge.amount)}</span></div>)}
          <div className="grid grid-cols-[1fr_auto] border-t border-slate-100 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700"><span>Subtotal</span><span className="tabular-nums">{money(visit.subtotal)}</span></div>
          {visit.discountAmount > 0 && <div className="grid grid-cols-[1fr_auto] border-t border-slate-100 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700"><span>Discount{visit.discountType === "percentage" && visit.discountValue !== null ? ` (${visit.discountValue}%)` : ""}</span><span className="tabular-nums">− {money(visit.discountAmount)}</span></div>}
          <div className="grid grid-cols-[1fr_auto] bg-slate-50 px-4 py-4 text-base font-bold text-slate-900"><span>Grand Total</span><span className="tabular-nums">{money(visit.totalAmount)}</span></div>
        </div>

        <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><span className="font-bold">Notes:</span> {visit.notes || "No remarks recorded."}</div>
      </div>

      <div className="clinic-modal-footer flex flex-wrap justify-end gap-2 px-4 py-3 sm:px-6">
        <button type="button" onClick={() => void generateDoctorChamberForm(visit, printedBy).catch(onPrintError)} className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"><FileText className="h-4 w-4" /> Print form</button>
        <button type="button" onClick={() => void generateDoctorChamberReceipt(visit, printedBy).catch(onPrintError)} className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"><Printer className="h-4 w-4" /> Print receipt</button>
      </div>
    </ClinicalOverviewShell>
  );
}
