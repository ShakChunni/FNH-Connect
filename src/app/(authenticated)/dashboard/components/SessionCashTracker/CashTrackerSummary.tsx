"use client";

import React from "react";
import { BedDouble, TrendingUp, TrendingDown } from "lucide-react";

interface CashTrackerSummaryProps {
  netCash: number;
  totalCollected: number;
  totalRefunded: number;
  transactionCount: number;
  ledger?: "general" | "hsi";
  /** Left out for HSI, which has no admissions. */
  admittedPatientCount?: number;
}

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
};

/**
 * Summary display showing net cash, collected, and refunded amounts
 */
export const CashTrackerSummary: React.FC<CashTrackerSummaryProps> = ({
  netCash,
  totalCollected,
  totalRefunded,
  transactionCount,
  ledger = "general",
  admittedPatientCount,
}) => {
  const isPositiveNet = netCash >= 0;

  return (
    <>
      {/* Net Cash Display */}
      <div className={`p-3.5 sm:p-4 rounded-2xl mb-2.5 shrink-0 ${ledger === "hsi" ? "bg-[var(--clinic-hsi-deep)]" : "bg-fnh-navy"}`}>
        <p className="text-xs text-white/70 font-medium mb-0.5">
          {ledger === "hsi" ? "HSI net collection" : "General net collection"}
        </p>
        <div className="flex items-end gap-2 flex-wrap">
          <p className="text-xl sm:text-2xl font-bold text-white tracking-tight tabular-nums">
            {formatCurrency(netCash)}
          </p>
          <div
            className={`flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-md mb-0.5 ${
              isPositiveNet
                ? "bg-emerald-400/20 text-emerald-300"
                : "bg-red-400/20 text-red-300"
            }`}
          >
            {isPositiveNet ? (
              <TrendingUp className="w-2.5 h-2.5" />
            ) : (
              <TrendingDown className="w-2.5 h-2.5" />
            )}
            {transactionCount} txns
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-2 mb-3 shrink-0">
        {admittedPatientCount !== undefined && (
          <div className="col-span-2 flex items-center justify-between gap-3 px-2.5 py-2 sm:px-3 rounded-xl bg-clinic-soft border border-clinic-line">
            <div className="flex items-center gap-1 text-clinic-ink">
              <BedDouble aria-hidden className="w-3 h-3" />
              <p className="text-xs font-medium">Patients admitted</p>
            </div>
            <p className="text-sm sm:text-base font-bold text-clinic-ink tabular-nums">
              {admittedPatientCount.toLocaleString("en-BD")}
            </p>
          </div>
        )}
        <div className="p-2.5 sm:p-3 rounded-xl bg-emerald-50 border border-emerald-100">
          <div className="flex items-center gap-1 mb-0.5">
            <TrendingUp className="w-3 h-3 text-emerald-600" />
            <p className="text-xs font-medium text-emerald-700">
              Collected
            </p>
          </div>
          <p className="text-sm sm:text-base font-bold text-emerald-700 tabular-nums">
            {formatCurrency(totalCollected)}
          </p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-red-50 border border-red-100">
          <div className="flex items-center gap-1 mb-0.5">
            <TrendingDown className="w-3 h-3 text-red-600" />
            <p className="text-xs font-medium text-red-700">
              Refunded
            </p>
          </div>
          <p className="text-sm sm:text-base font-bold text-red-700 tabular-nums">
            {formatCurrency(totalRefunded)}
          </p>
        </div>
      </div>
    </>
  );
};

export default CashTrackerSummary;
