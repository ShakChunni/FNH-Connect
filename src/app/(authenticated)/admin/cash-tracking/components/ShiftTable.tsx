"use client";

import React from "react";
import { AdminShift } from "../types";
import ShiftTableSkeleton from "./ShiftTableSkeleton";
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

  const formatDate = (dateStr: string) => formatBDT(dateStr, "d MMM yyyy, h:mm a");

  if (isLoading && shifts.length === 0) {
    return <ShiftTableSkeleton />;
  }

  // A failed load must not read as "no results".
  if (isError && shifts.length === 0) {
    return (
      <div role="alert" className="p-8 text-center">
        <p className="text-sm font-medium text-red-700">
          Could not load shift records.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 h-9 px-4 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }

  const STAFF_COL_WIDTH = "w-[200px] min-w-[200px]";

  return (
    <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {shifts.length > 0 && <ul className="divide-y divide-slate-100 @[52rem]:hidden">
        {shifts.map(shift => (
          <li key={shift.id}>
            <button type="button" onClick={() => onSelectShift(shift)} className="block w-full p-3.5 text-left transition-colors hover:bg-teal-50/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-700">
              <span className="flex items-start justify-between gap-2.5">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold break-words text-slate-900">{shift.staff.fullName}</span>
                  <span className="block text-xs text-slate-600">{formatDate(shift.startTime)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1"><StatusBadge status={shift.isActive ? "Active" : "Closed"} /><ChevronRight aria-hidden size={16} className="text-slate-500" /></span>
              </span>
              <span className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2 text-xs text-slate-600">
                <span>Expected<span className="block font-semibold text-slate-900">{formatCurrency(shift.systemCash)}</span></span>
                <span>Closing<span className="block font-semibold text-slate-900">{shift.isActive ? "—" : formatCurrency(shift.closingCash)}</span></span>
                <span>Variance<span className="block font-semibold text-slate-900">{shift.isActive ? "—" : formatCurrency(shift.variance)}</span></span>
              </span>
            </button>
          </li>
        ))}
      </ul>}
      {shifts.length > 0 && <div className="hidden w-full overflow-x-auto @[52rem]:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#eaf3f0] text-slate-800">
              <th
                className={cn(
                  "px-4 py-3 text-xs font-semibold uppercase tracking-wide",
                  STAFF_COL_WIDTH
                )}
              >
                Staff Details
              </th>
              <th className="px-4 py-3 sm:px-6 sm:py-4 text-xs font-semibold uppercase tracking-wide whitespace-nowrap">
                Shift Time
              </th>
              <th className="px-4 py-3 sm:px-6 sm:py-4 text-xs font-semibold uppercase tracking-wide text-right whitespace-nowrap">
                System Cash
              </th>
              <th className="px-4 py-3 sm:px-6 sm:py-4 text-xs font-semibold uppercase tracking-wide text-right whitespace-nowrap">
                Closing
              </th>
              <th className="px-4 py-3 sm:px-6 sm:py-4 text-xs font-semibold uppercase tracking-wide text-right whitespace-nowrap">
                Variance
              </th>
              <th className="px-4 py-3 sm:px-6 sm:py-4 text-xs font-semibold uppercase tracking-wide whitespace-nowrap text-center">
                Status
              </th>
              <th className="px-4 py-3 sm:px-6 sm:py-4 text-xs font-semibold uppercase tracking-wide w-[50px]"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shifts.map((shift) => (
              <tr
                key={shift.id}
                onClick={() => onSelectShift(shift)}
                className="hover:bg-slate-50 transition-colors cursor-pointer group"
              >
                <td
                  className={cn(
                    "px-4 py-3 sm:px-6 sm:py-4 sm:sticky sm:left-0 sm:z-10 bg-white group-hover:bg-slate-50 transition-colors sm:shadow-[2px_0_5px_rgba(0,0,0,0.02)]",
                    STAFF_COL_WIDTH
                  )}
                >
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-fnh-navy/5 flex items-center justify-center text-fnh-navy shrink-0">
                      <User className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                        {shift.staff.fullName}
                      </p>
                      <p className="text-2xs sm:text-xs text-slate-500 font-medium uppercase tracking-tight">
                        {shift.staff.role}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 sm:px-6 sm:py-4">
                  <div className="space-y-1 min-w-[140px]">
                    <div className="flex items-center gap-1.5 text-2xs sm:text-xs font-bold text-slate-700">
                      <Clock className="w-3 sm:w-3.5 h-3 sm:h-3.5 text-slate-400" />
                      {formatDate(shift.startTime)}
                    </div>
                    {shift.endTime ? (
                      <p className="text-2xs text-slate-500 font-medium ml-4.5 sm:ml-5">
                        Ended: {formatDate(shift.endTime)}
                      </p>
                    ) : (
                      <p className="text-2xs text-blue-700 font-bold ml-4.5 sm:ml-5 uppercase tracking-wider">
                        Currently Ongoing
                      </p>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 sm:px-6 sm:py-4 text-right">
                  <p className="font-bold text-slate-900 text-xs sm:text-sm tabular-nums">
                    {formatCurrency(shift.systemCash)}
                  </p>
                  <p className="text-2xs text-slate-500 font-medium">
                    {shift._count.payments} payments
                  </p>
                </td>
                <td className="px-4 py-3 sm:px-6 sm:py-4 text-right">
                  <p className="font-bold text-fnh-blue text-xs sm:text-sm tabular-nums">
                    {shift.isActive ? "—" : formatCurrency(shift.closingCash)}
                  </p>
                </td>
                <td className="px-4 py-3 sm:px-6 sm:py-4 text-right">
                  {shift.isActive ? <span className="text-sm text-slate-500">—</span> : <div
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-0.5 sm:px-3 sm:py-1 rounded-lg text-2xs sm:text-xs font-black tabular-nums",
                      shift.variance === 0
                        ? "text-emerald-700 bg-emerald-50"
                        : shift.variance > 0
                        ? "text-blue-700 bg-blue-50"
                        : "text-red-700 bg-red-50"
                    )}
                  >
                    {shift.variance > 0 ? "+" : ""}
                    {formatCurrency(shift.variance)}
                  </div>}
                </td>
                <td className="px-4 py-3 sm:px-6 sm:py-4 text-center">
                  <StatusBadge status={shift.isActive ? "Active" : "Closed"} />
                </td>
                <td className="px-4 py-3 sm:px-6 sm:py-4">
                  <button type="button" aria-label={`View shift for ${shift.staff.fullName}, ${formatDate(shift.startTime)}`} onClick={event => { event.stopPropagation(); onSelectShift(shift); }}
                    className="grid size-9 place-items-center rounded-lg bg-slate-100 text-slate-600 transition-colors hover:bg-teal-100 hover:text-teal-900 focus-visible:outline-2 focus-visible:outline-teal-800">
                    <ChevronRight aria-hidden size={17} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
      {shifts.length === 0 && !isLoading && (
        <div className="py-20 flex flex-col items-center text-slate-500">
          <AlertCircle className="w-10 h-10 sm:w-12 sm:h-12 mb-3 opacity-20" />
          <p className="font-medium text-xs sm:text-sm text-center px-4">
            No shift records found for the selected filters.
          </p>
        </div>
      )}
    </div>
  );
};

export default ShiftTable;
