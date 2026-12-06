"use client";

import { useState } from "react";
import { ArrowRightLeft, ChevronDown, CircleAlert } from "lucide-react";
import { isAxiosError } from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { WorkspaceAction } from "@/components/ui/WorkspaceControls";
import { useAuth } from "@/app/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import { api } from "@/lib/axios";
import { isAdminRole } from "@/lib/roles";
import type { reviewOrTransferPathology } from "@/services/pathologyHsiTransfer";

type Result = Awaited<ReturnType<typeof reviewOrTransferPathology>>;
const currency = (value: string) => `৳${Number(value).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

export default function MoveToHsi({ id, onBusyChange, onTransferred }: { id: number; onBusyChange: (busy: boolean) => void; onTransferred: () => void }) {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const path = `/pathology-patients/${id}/transfer`;

  function failure(error: unknown) {
    return isAxiosError(error) && typeof error.response?.data?.error === "string"
      ? error.response.data.error : "Unable to confirm the result. Review the receipt before retrying.";
  }

  async function preview() {
    if (busy) return;
    setOpen(true); setBusy(true); onBusyChange?.(true); setError(null); setData(null); setChecked(false);
    try { setData((await api.get<{ data: Result }>(path, { timeout: 30000 })).data.data); }
    catch (error) { setError(failure(error)); }
    finally { setBusy(false); onBusyChange?.(false); }
  }

  async function confirm() {
    if (data?.status !== "preview" || busy) return;
    setBusy(true); onBusyChange?.(true); setError(null);
    try {
      const { data: response } = await api.post<{ data: Result }>(path, { revision: data.revision, confirmClosedShifts: checked }, { timeout: 30000 });
      if (response.data.status !== "preview") {
        onTransferred();
        showNotification(`Pathology archived. HSI case ${response.data.hsiCase}, receipt ${response.data.hsiInvestigation}.`, "success");
        for (const key of ["pathologyPatients", "infertilityPatients", "infertilityTestPatients", "cash-handover", "session-cash", "dashboard", "infertility-cash-tracking-shifts", "infertility-cash-tracking-shift-details", "admin-infertility-shifts", "admin-infertility-shift-details", "admin-shifts", "admin-shift-details"]) {
          void client.invalidateQueries({ queryKey: [key] });
        }
      }
      setData(response.data);
    } catch (error) { setError(failure(error)); setData(null); }
    finally { setBusy(false); onBusyChange?.(false); }
  }

  if (!user || !isAdminRole(user.role)) return null;
  const review = data?.status === "preview" ? data : null;
  return (
    <details className="clinic-panel group overflow-hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold text-slate-800 hover:bg-clinic-soft [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-2"><ArrowRightLeft aria-hidden size={16} className="text-clinic-ink" /> Transfer options</span>
        <ChevronDown aria-hidden size={16} className="motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      {!open ? (
        <div className="space-y-3 border-t border-slate-100 p-4">
          <p className="text-sm text-slate-600">Move a receipt entered in the wrong portal. Review the destination and linked cash before confirming.</p>
          <WorkspaceAction variant="secondary" icon={ArrowRightLeft} onClick={() => void preview()}>Move to HSI</WorkspaceAction>
        </div>
      ) : (
       <>
        <div className="space-y-4 border-t border-slate-100 p-4 text-sm text-slate-700">
        {busy && !data && <p role="status">Checking the receipt and linked cash…</p>}
        {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-900">{error}</p>}
        {review && <>
          <div className="rounded-2xl border border-slate-200 p-4">
            <strong className="text-slate-950">{review.patientName}</strong><p>{review.originalNumber} · {review.hospitalName}</p>
            <p className="mt-2">Destination: {review.existingCase || "New HSI case for this patient"}</p>
            <p className="mt-2 font-medium">Paid {currency(review.paid)} · Due {currency(review.dues)}</p>
            <ul className="mt-2 list-inside list-disc">{review.tests.map((test, i) => <li key={i}>{test}</li>)}</ul>
          </div>
          {review.cashByShift.length > 0 && <div className="space-y-2"><h3 className="font-semibold">Cash that will move</h3>{review.cashByShift.map(shift => <div key={shift.generalShiftId} className="rounded-xl bg-slate-50 p-3">General #{shift.generalShiftId} → HSI {shift.hsiShiftId ? `#${shift.hsiShiftId}` : "linked shift"}<br />{currency(shift.collection)} collection · {currency(shift.refund)} refund</div>)}</div>}
          <p>The original receipt stays in the audit trail and its number remains reserved. This does not collect another payment.</p>
          {review.closedShiftIds.length > 0 && <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3"><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} /> <span>I reviewed the closed shifts. Keep their physical closing counts and update the recorded variance.</span></label>}
        </>}
        {data && data.status !== "preview" && <p className="rounded-xl bg-emerald-50 p-4 text-emerald-900">Available in HSI case <strong>{data.hsiCase}</strong> as receipt <strong>{data.hsiInvestigation}</strong>. The original number remains reserved.</p>}
        </div>
        {!data && error && !busy && (
          <div className="mx-4 mb-4">
            <WorkspaceAction variant="secondary" icon={CircleAlert} onClick={() => void preview()}>Refresh preview</WorkspaceAction>
          </div>
        )}
        {review && <ModalFooter onCancel={() => setOpen(false)} onSubmit={() => void confirm()} isSubmitting={busy} isDisabled={!!review.closedShiftIds.length && !checked} submitText="Confirm move" loadingText="Moving…" theme="portal" />}
       </>
      )}
    </details>
  );
}
