"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { animate, AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import NumberInput from "./Fields/NumberInput";
import { SlidingSwitch } from "./Fields/SlidingSwitch";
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

const MODES = [
  { value: "collect", text: "Collect money" },
  { value: "correct", text: "Edit total paid" },
] as const;

const linkClassName =
  "min-h-9 rounded-md text-xs font-semibold text-clinic-ink underline underline-offset-2 hover:text-clinic sm:text-sm";

/** Panel colour by how much of the bill is covered, including the amount being typed. */
const TONES = {
  none: "border-clinic-ink bg-clinic-ink",
  unpaid: "border-red-800 bg-red-800",
  partial: "border-amber-800 bg-amber-800",
  paid: "border-emerald-800 bg-emerald-800",
} as const;

/** Counts to the new amount; screen readers get the final value only. */
function AnimatedTaka({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(value);
  const current = useRef(value);

  useEffect(() => {
    if (current.current === value) return;
    const controls = animate(current.current, value, {
      duration: reduceMotion ? 0 : 0.35,
      ease: "easeOut",
      onUpdate: (next) => {
        current.current = next;
        // Whole taka while moving, the exact amount at the end.
        setShown(next === value ? value : Math.round(next));
      },
      onComplete: () => {
        current.current = value;
        setShown(value);
      },
    });
    return () => controls.stop();
  }, [value, reduceMotion]);

  return (
    <>
      <span aria-hidden>{formatTaka(shown)}</span>
      <span className="sr-only">{formatTaka(value)}</span>
    </>
  );
}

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
  const { base, openingDue, collecting, refund, due, excess } = summarizePayment(payment);
  const isSavedBill = alreadyPaid !== null;
  const isSettled = isSavedBill && openingDue === 0;
  const tone: keyof typeof TONES =
    disabled || (grandTotal === 0 && paidAmount === 0)
      ? "none"
      : excess > 0 || paidAmount === 0
        ? "unpaid"
        : due > 0
          ? "partial"
          : "paid";
  const dueLabel =
    excess > 0 && !disabled
      ? "More than the bill by"
      : tone === "paid"
        ? "Fully paid"
        : collecting > 0
          ? "Still due"
          : refund > 0 && !disabled
            ? "Due after this change"
            : "Due now";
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
    <section aria-label="Payment" className={`@container overflow-hidden rounded-2xl border-2 transition-colors duration-300 ${TONES[tone]}`}>
      <div className="@xl:grid @xl:grid-cols-2">
        <div className="p-4 text-white sm:p-5">
          <p className="flex items-center gap-1.5 text-sm font-medium text-white/90">
            {tone === "paid" && <CheckCircle2 aria-hidden className="size-4" />}
            <span key={dueLabel} className="clinic-swap">{dueLabel}</span>
          </p>
          <p className="mt-0.5 text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">
            <AnimatedTaka value={excess > 0 && !disabled ? excess : due} />
          </p>
          <div aria-hidden className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-white/25">
            <div className="bg-white transition-[width] duration-300 ease-out" style={{ width: `${percentOfBill(Math.min(base, paidAmount))}%` }} />
            <div className="bg-white/65 transition-[width] duration-300 ease-out" style={{ width: `${percentOfBill(collecting)}%` }} />
          </div>
          <dl className="mt-3 flex justify-between gap-4 text-sm">
            <div>
              <dt className="text-white/90">{isSavedBill ? "Already paid" : "Paying now"}</dt>
              <dd className="font-semibold tabular-nums">
                {formatTaka(isSavedBill ? base : collecting)}
                {isSavedBill && collecting > 0 && <span> + {formatTaka(collecting)} now</span>}
              </dd>
            </div>
            <div className="text-right">
              <dt className="text-white/90">Total bill</dt>
              <dd className="font-semibold tabular-nums">{formatTaka(grandTotal)}</dd>
            </div>
          </dl>
        </div>

        <div className="bg-white p-4 sm:p-5">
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
            <SlidingSwitch
              label="Payment action"
              options={MODES}
              value={mode}
              onChange={switchMode}
              className="mb-4"
            />
          )}

          <label htmlFor={inputId} className="mb-2 block text-base font-semibold text-slate-900">
            <span key={label} className="clinic-swap block">{label}</span>
          </label>
          <div
            className={`field flex h-16 items-center gap-2 pl-4 pr-2 ${
              disabled
                ? "field-locked"
                : showIssue
                  ? "field-error"
                  : collecting > 0 || mode === "correct"
                    ? "field-filled"
                    : "field-empty"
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
            <AnimatePresence initial={false}>
              {mode === "collect" && !disabled && openingDue > 0 && collecting !== openingDue && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  type="button"
                  onClick={collectFull}
                  className="h-11 shrink-0 rounded-lg bg-clinic-tint px-3 text-sm font-semibold text-clinic-ink transition-colors hover:bg-clinic-line focus-visible:outline-2 focus-visible:outline-clinic"
                >
                  Full due
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <div id={helpId} aria-live="polite" className="mt-3 text-sm">
            {showIssue ? (
              <p key="issue" className="clinic-swap font-medium text-red-700">{issue}.</p>
            ) : refund > 0 ? (
              <p key="refund" className="clinic-swap font-medium text-amber-800">
                Total paid goes down by {formatTaka(refund)}. Saving takes this off your shift cash as a refund.
              </p>
            ) : collecting > 0 ? (
              <p key="collecting" className="clinic-swap font-medium text-slate-700">
                Saving records {formatTaka(collecting)} received.
              </p>
            ) : (
              <p key={`hint-${mode}`} className="clinic-swap text-slate-600">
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
