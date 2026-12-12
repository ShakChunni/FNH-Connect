"use client";

import React from "react";
import { ModalShell } from "@/components/ui/ModalShell";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { useInfertilityShiftDetails } from "../hooks";
import {
  Wallet,
  Clock,
  User,
  AlertTriangle,
  FileText,
  Receipt,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TONE_TEXT } from "@/lib/statusStyles";
import { formatBDT } from "@/lib/timezone";
import CashMovementLog from "./CashMovementLog";

interface ShiftDetailModalProps {
  shiftId: number;
  isOpen: boolean;
  onClose: () => void;
}

const ShiftDetailSkeleton = () => (
  <div className="animate-pulse space-y-6 sm:space-y-8">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
      {[...Array(4)].map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="mb-3 h-2 w-16 rounded bg-slate-100" />
          <div className="mb-2 flex items-center gap-2">
            <div className="h-4 w-4 rounded-full bg-slate-100" />
            <div className="h-4 w-24 rounded bg-slate-200" />
          </div>
          <div className="ml-6 h-2 w-12 rounded bg-slate-50" />
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 h-3 w-32 rounded bg-slate-200" />
          <div className="space-y-4">
            <div className="flex justify-between border-b pb-3">
              <div className="h-2 w-16 rounded bg-slate-100" />
              <div className="h-2 w-12 rounded bg-slate-100" />
            </div>
            <div className="flex justify-between border-b pb-3">
              <div className="h-2 w-16 rounded bg-slate-100" />
              <div className="h-2 w-12 rounded bg-slate-100" />
            </div>
            <div className="h-10 rounded-xl bg-slate-50" />
          </div>
        </div>
      </div>
      <div className="lg:col-span-8">
        <div className="min-h-[400px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="h-12 bg-fnh-navy/10" />
          <div className="space-y-6 p-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex gap-4">
                <div className="h-10 w-10 rounded-xl bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/3 rounded bg-slate-100" />
                  <div className="h-2 w-1/4 rounded bg-slate-50" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </div>
);

const ShiftDetailModal: React.FC<ShiftDetailModalProps> = ({
  shiftId,
  isOpen,
  onClose,
}) => {
  const { data: shift, isLoading, refetch } = useInfertilityShiftDetails(
    isOpen && shiftId ? shiftId : null,
  );

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency: "BDT",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateStr: string) =>
    formatBDT(dateStr, "d MMM yyyy, h:mm a");

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      className="flex h-[90vh] w-full max-w-[95%] flex-col overflow-hidden rounded-2xl sm:max-w-5xl"
    >
      <ModalHeader
        icon={Wallet}
        title="HSI Center Shift Report"
        subtitle={`Summary of HSI Center shift #${shiftId}`}
        onClose={onClose}
        iconColor="indigo"
      />

      <div className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6 lg:p-8">
        {isLoading ? (
          <ShiftDetailSkeleton />
        ) : shift ? (
          <div className="space-y-6 pb-10 sm:space-y-8">
            {/* Header Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <p className="mb-1 text-xs font-medium text-slate-500 sm:mb-2">
                  Staff Member
                </p>
                <div className="flex items-center gap-2">
                  <User size={14} className="shrink-0 text-clinic" />
                  <p className="truncate text-sm font-bold text-slate-900 sm:text-base">
                    {shift.staff.fullName}
                  </p>
                </div>
                <p className="ml-5.5 text-xs tracking-tighter text-slate-500">
                  {shift.staff.role}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <p className="mb-1 text-xs font-medium text-slate-500 sm:mb-2">
                  Shift Timing
                </p>
                <div className="flex items-center gap-2">
                  <Clock size={14} className="shrink-0 text-clinic" />
                  <p className="text-xs font-bold tabular-nums text-slate-900 sm:text-[13px]">
                    {formatDate(shift.startTime)}
                  </p>
                </div>
                {shift.endTime ? (
                  <p className="ml-5.5 text-xs text-slate-500">
                    To {formatDate(shift.endTime)}
                  </p>
                ) : (
                  <p className="ml-5.5 text-xs font-semibold text-clinic-ink">
                    Ongoing
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <p className="mb-1 text-xs font-medium text-slate-500 sm:mb-2">
                  Opening Cash
                </p>
                <p className="text-base font-bold tabular-nums text-slate-900 sm:text-lg">
                  {formatCurrency(shift.openingCash)}
                </p>
              </div>

              <div
                className={cn(
                  "rounded-2xl border border-l-4 border-slate-200 bg-white p-4 shadow-sm sm:p-5",
                  shift.isActive
                    ? "border-l-clinic"
                    : shift.variance === 0
                      ? "border-l-emerald-500"
                      : "border-l-red-500",
                )}
              >
                <p className="mb-1 text-xs font-medium text-slate-500 sm:mb-2">
                  Final Variance
                </p>
                <div
                  className={cn(
                    "text-base font-bold tabular-nums sm:text-lg",
                    shift.isActive
                      ? "text-slate-500"
                      : shift.variance === 0
                        ? TONE_TEXT.success
                        : TONE_TEXT.danger,
                  )}
                >
                  {shift.isActive ? "—" : formatCurrency(shift.variance)}
                </div>
              </div>
            </div>

            {/* Reconciliation Summary */}
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h5 className="mb-5 flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <FileText size={16} className="text-clinic" />
                    Session Summary
                  </h5>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-50 pb-3">
                      <span className="text-xs font-medium tracking-tight text-slate-500">
                        Collections
                      </span>
                      <span className="text-xs font-bold tabular-nums text-emerald-700 sm:text-sm">
                        +{formatCurrency(shift.totalCollected)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-50 pb-3">
                      <span className="text-xs font-medium tracking-tight text-slate-500">
                        Refunds
                      </span>
                      <span className="text-xs font-bold tabular-nums text-red-700 sm:text-sm">
                        -{formatCurrency(shift.totalRefunded)}
                      </span>
                    </div>
                    {!shift.isActive && (
                      <div className="flex items-center justify-between border-b border-slate-50 pb-3">
                        <span className="text-xs font-medium tracking-tight text-slate-500">
                          Closing Cash
                        </span>
                        <span className="text-xs font-bold tabular-nums text-slate-900 sm:text-sm">
                          {formatCurrency(shift.closingCash)}
                        </span>
                      </div>
                    )}
                    <div className="mt-4 flex items-center justify-between rounded-xl border border-clinic-line bg-clinic-soft p-3">
                      <span className="text-xs font-medium text-clinic-ink">
                        Expected System Cash
                      </span>
                      <span className="text-sm font-bold tabular-nums text-clinic-ink sm:text-base">
                        {formatCurrency(shift.systemCash)}
                      </span>
                    </div>
                  </div>

                  {shift.notes && (
                    <div className="mt-6 rounded-xl border border-amber-100 bg-amber-50 p-3 sm:p-4">
                      <div className="mb-1.5 flex items-center gap-2">
                        <AlertTriangle size={12} className="text-amber-600" />
                        <p className="text-xs font-medium text-amber-700">
                          Shift Notes
                        </p>
                      </div>
                      <p className="text-xs leading-relaxed font-medium italic text-amber-800">
                        {shift.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Transactions Log */}
              <div className="lg:col-span-8">
                <div className="flex min-h-[400px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between bg-fnh-navy px-5 py-3 sm:px-6 sm:py-4">
                    <h5 className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Receipt size={16} />
                      Detailed Logs
                    </h5>
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold tracking-tight text-white">
                      {shift.cashMovements.length} Movements
                    </span>
                  </div>
                  <div className="max-h-[500px] flex-1 overflow-y-auto">
                    <CashMovementLog movements={shift.cashMovements} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            role="alert"
            className="flex h-full flex-col items-center justify-center py-20 text-center text-slate-500"
          >
            <AlertTriangle size={48} className="mb-4 opacity-10" />
            <p className="text-sm font-medium text-red-700">
              Could not load shift details.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 h-9 cursor-pointer rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
            >
              Try again
            </button>
          </div>
        )}
      </div>

      <div className="flex justify-end border-t border-slate-200 bg-white px-6 py-4 sm:px-8 sm:py-5">
        <button
          type="button"
          onClick={onClose}
          className="h-10 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-6 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
        >
          Close
        </button>
      </div>
    </ModalShell>
  );
};

export default ShiftDetailModal;
