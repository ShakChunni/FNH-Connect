"use client";
import React from "react";
import {
  CreditCard,
  BadgePercent,
  AlertCircle,
  ShieldCheck,
  Wallet,
  TrendingDown,
  Receipt,
  BedDouble,
  LogOut,
} from "lucide-react";
import { AdmissionPatientData } from "../../../../../types";
import { splitAdmissionPayment } from "@/lib/admissionCollection";
import { cn } from "@/lib/utils";
import { TONE_BADGE } from "@/lib/statusStyles";

interface FinancialOverviewProps {
  patient: AdmissionPatientData;
}

export const FinancialOverview: React.FC<FinancialOverviewProps> = ({
  patient,
}) => {
  const formatCurrency = (amount: number) => {
    return `৳${amount.toLocaleString("en-BD")}`;
  };

  const stats = [
    {
      label: "Total Amount",
      value: patient.totalAmount,
      icon: Receipt,
      bg: "bg-slate-50",
      border: "border-slate-100",
      color: "text-slate-600",
      valueColor: "text-slate-900",
    },
    {
      label: "Discount",
      value: patient.discountAmount || 0,
      icon: BadgePercent,
      bg: "bg-orange-50",
      border: "border-orange-100",
      color: "text-orange-600",
      valueColor: "text-orange-700",
      prefix: patient.discountAmount && patient.discountAmount > 0 ? "-" : "",
    },
    {
      label: "Grand Total",
      value: patient.grandTotal,
      icon: CreditCard,
      bg: "bg-clinic-soft",
      border: "border-clinic-line",
      color: "text-clinic",
      valueColor: "text-clinic-ink",
    },
  ];

  const collected = splitAdmissionPayment(patient);
  const payments = [
    { label: "Admission fee", value: collected.admissionFee, icon: BedDouble, color: "text-slate-800" },
    { label: "Discharge", value: collected.discharge, icon: LogOut, color: "text-clinic-ink" },
    { label: "Total paid", value: patient.paidAmount, icon: TrendingDown, color: "text-emerald-700" },
    {
      label: "Due",
      value: patient.dueAmount,
      icon: AlertCircle,
      color: patient.dueAmount > 0 ? "text-red-600" : "text-slate-500",
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden sm:flex p-2 bg-emerald-50 rounded-xl text-emerald-700 border border-emerald-100/50">
          <Wallet size={16} />
        </div>
        <div>
          <h4 className="text-xs font-semibold text-slate-800 leading-tight">
            Financial Overview
          </h4>
          <p className="hidden sm:block text-xs font-medium text-slate-500 mt-0.5">
            Payment summary & billing
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4">
        {stats.map((stat, idx) => (
          <div
            key={idx}
            className={cn(
              "p-3 sm:p-4 rounded-xl sm:rounded-2xl border",
              stat.bg,
              stat.border
            )}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 mb-1 sm:mb-2">
              <stat.icon size={12} className={stat.color} />
              <p
                className={cn(
                  "text-xs font-medium",
                  stat.color
                )}
              >
                {stat.label}
              </p>
            </div>
            <p
              className={cn("text-base sm:text-xl font-bold", stat.valueColor)}
            >
              {stat.prefix || ""}
              {formatCurrency(stat.value)}
            </p>
          </div>
        ))}
      </div>

      {/* Payment Status Card */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-100 p-3 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
          {/* How the money collected splits, then what is still owed */}
          <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            {payments.map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="space-y-0.5 sm:space-y-1">
                <dt className="flex items-center gap-1 text-xs font-medium text-slate-500">
                  <Icon aria-hidden size={10} strokeWidth={2.5} />
                  {label}
                </dt>
                <dd className={cn("text-sm font-bold tabular-nums sm:text-lg", color)}>
                  {formatCurrency(value)}
                </dd>
              </div>
            ))}
          </dl>

          {/* Status Badge */}
          <div
            className={cn(
              "flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-xs font-semibold ring-1 ring-inset transition-colors",
              patient.dueAmount > 0
                ? TONE_BADGE.danger
                : TONE_BADGE.success
            )}
          >
            {patient.dueAmount > 0 ? (
              <>
                <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4" />
                Pending
              </>
            ) : (
              <>
                <ShieldCheck className="w-3 h-3 sm:w-4 sm:h-4" />
                Paid
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
