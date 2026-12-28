"use client";

import React from "react";
import { AdminShift } from "../types";
import ShiftTableSkeleton from "../../cash-tracking/components/ShiftTableSkeleton";
import { Clock, User, AlertCircle, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatBDT } from "@/lib/timezone";

interface ShiftTableProps {
  shifts: AdminShift[];
  isLoading: boolean;
  isError?: boolean;
  onRetry?: () => void;
  onSelectShift: (shift: AdminShift) => void;
}

const ShiftTable: React.FC<ShiftTableProps> = ({
  shifts,
  isLoading,
  isError,
  onRetry,
  onSelectShift,
}) => {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency: "BDT",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateStr: string) =>
    formatBDT(dateStr, "d MMM yyyy, h:mm a");

  if (isLoading && shifts.length === 0) {
    return <ShiftTableSkeleton />;
  }

  // A failed load must not read as "no results".
  if (isError && shifts.length === 0) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs"
      >
        <p className="text-sm font-medium text-red-700">
          Could not load HSI Center shift records.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 h-9 cursor-pointer rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
        >
          Try again
        </button>
      </div>
    );
  }

  const STAFF_COL_WIDTH = "w-[200px] min-w-[200px]";

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm sm:rounded-2xl">
      {shifts.length > 0 && (
        <ul className="divide-y divide-slate-100 @[52rem]:hidden">
          {shifts.map((shift) => (
            <li key={shift.id}>
              <button
                type="button"
                onClick={() => onSelectShift(shift)}
                className="block w-full cursor-pointer p-3.5 text-left transition-colors hover:bg-clinic-soft/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-clinic"
              >
                <span className="flex items-start justify-between gap-2.5">
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-semibold text-slate-900">
                      {shift.staff.fullName}
                    </span>
                    <span className="block text-xs text-slate-600">
                      {formatDate(shift.startTime)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <StatusBadge status={shift.isActive ? "Active" : "Closed"} />
                    <ChevronRight
                      aria-hidden
                      size={16}
                      className="text-slate-500"
                    />
                  </span>
                </span>
                <span className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2 text-xs text-slate-600">
                  <span>
                    Expected
                    <span className="block font-semibold tabular-nums text-slate-900">
                      {formatCurrency(shift.systemCash)}
                    </span>
                  </span>
                  <span>
                    Closing
                    <span className="block font-semibold tabular-nums text-slate-900">
                      {shift.isActive ? "—" : formatCurrency(shift.closingCash)}
                    </span>
                  </span>
                  <span>
                    Variance
                    <span className="block font-semibold tabular-nums text-slate-900">
                      {shift.isActive ? "—" : formatCurrency(shift.variance)}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {shifts.length > 0 && (
        <div className="hidden w-full overflow-x-auto @[52rem]:block">
          <table className="clinic-table w-full border-collapse text-left">
            <thead>
              <tr className="bg-fnh-navy text-white">
                <th
                  className={cn(
                    "px-4 py-3 text-xs font-semibold uppercase tracking-wide",
                    STAFF_COL_WIDTH,
                  )}
                >
                  Staff Details
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide sm:px-6 sm:py-4">
                  Shift Time
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide sm:px-6 sm:py-4">
                  System Cash
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide sm:px-6 sm:py-4">
                  Closing
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide sm:px-6 sm:py-4">
                  Variance
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide sm:px-6 sm:py-4">
                  Status
                </th>
                <th className="w-[50px] px-4 py-3 text-xs font-semibold uppercase tracking-wide sm:px-6 sm:py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shifts.map((shift) => (
                <tr
                  key={shift.id}
                  onClick={() => onSelectShift(shift)}
                  className="group cursor-pointer transition-colors hover:bg-slate-50"
                >
                  <td
                    className={cn(
                      "bg-white px-4 py-3 transition-colors group-hover:bg-slate-50 sm:sticky sm:left-0 sm:z-10 sm:px-6 sm:py-4 sm:shadow-[2px_0_5px_rgba(0,0,0,0.02)]",
                      STAFF_COL_WIDTH,
                    )}
                  >
                    <div className="flex items-center gap-2 sm:gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-clinic-soft text-clinic-ink sm:h-10 sm:w-10 sm:rounded-xl">
                        <User className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900 sm:text-sm">
                          {shift.staff.fullName}
                        </p>
                        <p className="text-xs font-medium tracking-tight text-slate-500">
                          {shift.staff.role}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 sm:px-6 sm:py-4">
                    <div className="min-w-[140px] space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <Clock className="h-3 w-3 text-slate-400 sm:h-3.5 sm:w-3.5" />
                        {formatDate(shift.startTime)}
                      </div>
                      {shift.endTime ? (
                        <p className="ml-4.5 text-xs font-medium text-slate-500 sm:ml-5">
                          Ended: {formatDate(shift.endTime)}
                        </p>
                      ) : (
                        <p className="ml-4.5 text-xs font-semibold text-clinic-ink sm:ml-5">
                          Currently Ongoing
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right sm:px-6 sm:py-4">
                    <p className="text-xs font-bold tabular-nums text-slate-900 sm:text-sm">
                      {formatCurrency(shift.systemCash)}
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      {shift._count.payments} payments
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right sm:px-6 sm:py-4">
                    <p className="text-xs font-bold tabular-nums text-clinic-ink sm:text-sm">
                      {shift.isActive ? "—" : formatCurrency(shift.closingCash)}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right sm:px-6 sm:py-4">
                    {shift.isActive ? (
                      <span className="text-sm text-slate-500">—</span>
                    ) : (
                      <div
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold tabular-nums sm:px-3 sm:py-1",
                          shift.variance === 0
                            ? "bg-emerald-50 text-emerald-700"
                            : shift.variance > 0
                              ? "bg-blue-50 text-blue-700"
                              : "bg-red-50 text-red-700",
                        )}
                      >
                        {shift.variance > 0 ? "+" : ""}
                        {formatCurrency(shift.variance)}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center sm:px-6 sm:py-4">
                    <StatusBadge status={shift.isActive ? "Active" : "Closed"} />
                  </td>
                  <td className="px-4 py-3 sm:px-6 sm:py-4">
                    <button
                      type="button"
                      aria-label={`View shift for ${shift.staff.fullName}, ${formatDate(shift.startTime)}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelectShift(shift);
                      }}
                      className="grid size-9 cursor-pointer place-items-center rounded-lg bg-slate-100 text-slate-600 transition-colors hover:bg-clinic-tint hover:text-clinic-ink focus-visible:outline-2 focus-visible:outline-clinic"
                    >
                      <ChevronRight aria-hidden size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shifts.length === 0 && !isLoading && (
        <div className="flex flex-col items-center py-20 text-slate-500">
          <AlertCircle className="mb-3 h-10 w-10 opacity-20 sm:h-12 sm:w-12" />
          <p className="px-4 text-center text-xs font-medium sm:text-sm">
            No HSI Center shift records found for the selected filters.
          </p>
        </div>
      )}
    </div>
  );
};

export default ShiftTable;
