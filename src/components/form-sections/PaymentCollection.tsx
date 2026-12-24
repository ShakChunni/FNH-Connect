"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import NumberInput from "./Fields/NumberInput";
import {
  formatTaka,
  getPaymentIssue,
  roundMoney,
  summarizePayment,
  type PaymentInput,
} from "@/lib/paymentCollection";

interface PaymentCollectionProps extends PaymentInput {
  /** Receives the new total paid, never just the amount collected now. */
  onPaidAmountChange: (totalPaid: number) => void;
  /** Lock the inputs, for example on a canceled admission. */
  disabled?: boolean;
  minimumLabel?: string;
}

type Mode = "collect" | "correct";

const MODES: ReadonlyArray<{ value: Mode; name: string }> = [
  { value: "collect", name: "Collect money" },
  { value: "correct", name: "Edit total paid" },
];

const linkClassName =
  "min-h-9 rounded-md text-xs font-semibold text-clinic-ink underline underline-offset-2 hover:text-clinic sm:text-sm";

/**
 * Payment entry for a bill: what is already paid stays read-only, and staff type
 * only the money they are receiving now. Lowering the paid total is a separate,
 * deliberate step because saving it records a cash refund.
 */
export function PaymentCollection({
  onPaidAmountChange,
  disabled = false,
  minimumLabel,
  ...payment
}: PaymentCollectionProps) {
  const { grandTotal, paidAmount, alreadyPaid, minimumPaid = 0 } = payment;
  const { base, openingDue, collecting, refund, due } = summarizePayment(payment);
  const isSavedBill = alreadyPaid !== null;
  const isSettled = isSavedBill && openingDue === 0;
  const percentOfBill = (amount: number) =>
    grandTotal > 0 ? Math.min(100, (amount / grandTotal) * 100) : 0;
  const issue = disabled ? null : getPaymentIssue(payment);
  const billBelowPaid = !disabled && isSavedBill && collecting === 0 && refund === 0 && issue !== null;

  const inputId = useId();
  const helpId = useId();
  const [mode, setMode] = useState<Mode>("collect");
  const [draft, setDraft] = useState(collecting > 0 ? String(collecting) : "");
  // The typed text is kept as is; only a change from outside this input replaces it.
  const lastSeen = useRef({ paidAmount, base });

  useEffect(() => {
    if (lastSeen.current.paidAmount === paidAmount && lastSeen.current.base === base) return;
    lastSeen.current = { paidAmount, base };
    // A restored lower total must stay visible as a correction, not an empty box.
    const isCorrection = paidAmount < base && !disabled;
    setMode(isCorrection ? "correct" : "collect");
    if (isCorrection) setDraft(String(paidAmount));
    else setDraft(paidAmount > base ? String(roundMoney(paidAmount - base)) : "");
  }, [paidAmount, base, disabled]);

  const emit = (total: number) => {
    const next = roundMoney(total);
    lastSeen.current = { paidAmount: next, base };
    onPaidAmountChange(next);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const text = event.target.value;
    // Typing "-" is already blocked; this stops a pasted negative becoming a refund.
    if (Number(text) < 0) return;
    setDraft(text);
    // An empty box means "no change", so clearing it can never record a refund.
    if (text === "") emit(base);
    else emit(mode === "correct" ? Number(text) : base + Number(text));
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setDraft(next === "correct" ? String(base) : "");
    emit(base);
  };

  const refundDifference = () => {
    setMode("correct");
    setDraft(String(grandTotal));
    emit(grandTotal);
  };

  const collectFull = () => {
    setDraft(String(openingDue));
    emit(base + openingDue);
  };

  const label = mode === "correct"
    ? "Total paid so far"
    : isSavedBill ? "Collecting now" : "Amount received";
  const showIssue = issue !== null && !billBelowPaid;

  return (
    <section aria-label="Payment" className="@container overflow-hidden rounded-2xl border-2 border-clinic-ink bg-white">
      <div className="@xl:grid @xl:grid-cols-2">
        <div className="bg-clinic-ink p-4 text-white sm:p-5">
          <p className="text-sm font-medium text-white/85">{isSavedBill ? "Due now" : "To pay"}</p>
          <p className="mt-0.5 flex items-center gap-2 text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">
            {formatTaka(openingDue)}
            {isSettled && !disabled && <CheckCircle2 aria-hidden className="size-7 text-emerald-300" />}
          </p>
          <div aria-hidden className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/20">
            <div className="bg-emerald-300 transition-[width] duration-200" style={{ width: `${percentOfBill(Math.min(base, paidAmount))}%` }} />
            <div className="bg-emerald-300/60 transition-[width] duration-200" style={{ width: `${percentOfBill(collecting)}%` }} />
          </div>
          <dl className="mt-3 flex justify-between gap-4 text-sm">
            <div>
              <dt className="text-white/85">Already paid</dt>
              <dd className="font-semibold tabular-nums">{formatTaka(base)}</dd>
            </div>
            <div className="text-right">
              <dt className="text-white/85">Total bill</dt>
              <dd className="font-semibold tabular-nums">{formatTaka(grandTotal)}</dd>
            </div>
          </dl>
        </div>

        <div className="p-4 sm:p-5">
          {billBelowPaid && (
            <div role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="flex items-start gap-2">
                <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
                {issue}.
              </p>
              <button type="button" onClick={refundDifference} className={`mt-1 ${linkClassName}`}>
                Refund {formatTaka(base - grandTotal)}
              </button>
            </div>
          )}

          {isSavedBill && !disabled && base > 0 && (
            <div role="group" aria-label="Payment action" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1">
              {MODES.map(({ value, name }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => mode !== value && switchMode(value)}
                  className={`min-h-11 rounded-lg px-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-clinic ${
                    mode === value
                      ? "bg-white font-bold text-clinic-ink shadow-sm"
                      : "font-medium text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}

          <label htmlFor={inputId} className="mb-2 block text-base font-semibold text-slate-900">
            {label}
          </label>
          <div
            className={`flex h-16 items-center gap-2 rounded-xl border-2 pl-4 pr-2 transition-colors focus-within:ring-2 ${
              disabled
                ? "border-slate-200 bg-slate-100"
                : showIssue
                  ? "border-red-500 bg-white focus-within:border-red-600 focus-within:ring-red-100"
                  : "border-slate-300 bg-white focus-within:border-clinic focus-within:ring-clinic/20"
            }`}
          >
            <span aria-hidden className="text-2xl font-medium text-slate-500">৳</span>
            <NumberInput
              id={inputId}
              value={draft}
              onChange={handleChange}
              disabled={disabled}
              placeholder="0"
              min="0"
              step="any"
              inputMode="decimal"
              aria-describedby={helpId}
              aria-invalid={showIssue || undefined}
              className="h-full w-full min-w-0 flex-1 bg-transparent text-2xl font-bold tabular-nums text-slate-900 outline-none placeholder:font-medium placeholder:text-slate-400 disabled:cursor-not-allowed"
            />
            {mode === "collect" && !disabled && openingDue > 0 && collecting !== openingDue && (
              <button
                type="button"
                onClick={collectFull}
                className="h-11 shrink-0 rounded-lg bg-clinic-soft px-3 text-sm font-semibold text-clinic-ink transition-colors hover:bg-clinic-tint focus-visible:outline-2 focus-visible:outline-clinic"
              >
                Full due
              </button>
            )}
          </div>

          <div id={helpId} aria-live="polite" className="mt-3 text-sm">
            {showIssue ? (
              <p className="font-medium text-red-700">{issue}.</p>
            ) : refund > 0 ? (
              <p className="font-medium text-amber-800">
                Total paid goes down by {formatTaka(refund)}. Saving takes this off your shift cash as a refund.
              </p>
            ) : collecting > 0 ? (
              <p className="flex items-baseline justify-between gap-3 font-medium text-slate-700">
                Still due after this
                <span className={`text-lg font-bold tabular-nums ${due > 0 ? "text-red-700" : "text-emerald-700"}`}>{formatTaka(due)}</span>
              </p>
            ) : (
              <p className="text-slate-600">
                {disabled
                  ? "No payment can be taken."
                  : mode === "correct"
                    ? "Change this to the correct total the patient has paid."
                    : isSettled
                      ? "Fully paid. Nothing to collect."
                      : isSavedBill
                        ? "Leave empty if no money is being taken now."
                        : "Enter the money received from the patient."}
              </p>
            )}
            {!isSavedBill && !showIssue && minimumPaid > 0 && minimumLabel ? (
              <p className="mt-1 text-slate-600">Includes the {formatTaka(minimumPaid)} {minimumLabel}.</p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

export default PaymentCollection;
