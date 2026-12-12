"use client";

import React, { useEffect, useRef, useState } from "react";
import { Printer, RefreshCw, FileText, List } from "lucide-react";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import motion from "@/components/ui/icon-motion.module.css";

interface CashTrackerHeaderProps {
  periodLabel: string;
  shiftsCount: number;
  isFetching: boolean;
  hasData: boolean;
  isLoadingDetailedReport?: boolean;
  ledgerLabel?: string;
  adminOverview?: boolean;
  showRefreshButton?: boolean;
  onGenerateReport: () => void;
  onGenerateDetailedReport?: () => void;
  onRefresh?: () => void;
}

/**
 * Header component with title and action buttons
 */
export const CashTrackerHeader: React.FC<CashTrackerHeaderProps> = ({
  periodLabel,
  shiftsCount,
  isFetching,
  hasData,
  isLoadingDetailedReport = false,
  ledgerLabel,
  adminOverview,
  showRefreshButton = true,
  onGenerateReport,
  onGenerateDetailedReport,
  onRefresh,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const printButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setIsDropdownOpen(false), [ledgerLabel]);

  const handleSummaryReport = () => {
    onGenerateReport();
    setIsDropdownOpen(false);
  };

  const handleDetailedReport = () => {
    onGenerateDetailedReport?.();
    setIsDropdownOpen(false);
  };

  return (
    <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-fnh-navy-dark sm:text-lg">
          {adminOverview ? "Reception Cash Tracker" : "Cash Tracker"}
        </h2>
        <p className="flex flex-wrap items-center gap-1 text-xs text-slate-600">
          {ledgerLabel && <span className="font-medium">{ledgerLabel} ·</span>}
          <span>{periodLabel}</span>
          {shiftsCount > 1 && (
            <span className="text-fnh-navy">• {shiftsCount} shifts</span>
          )}
          {!showRefreshButton && isFetching && (
            <span
              aria-live="polite"
              className="ml-1 inline-flex items-center gap-1 rounded-full bg-clinic-soft px-2 py-0.5 text-[11px] font-medium text-clinic-ink"
            >
              <span
                aria-hidden
                className="size-1.5 rounded-full bg-clinic motion-safe:animate-pulse"
              />
              Updating
            </span>
          )}
        </p>
      </div>
      <div className="flex items-center gap-1">
        {/* Print Report Dropdown */}
        <div className="relative">
          <button
            ref={printButtonRef}
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            disabled={!hasData || isFetching || isLoadingDetailedReport}
            className={`${motion.trigger} flex h-9 w-9 items-center justify-center rounded-lg bg-fnh-navy/5 text-fnh-navy hover:bg-fnh-navy/10 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
            aria-label={ledgerLabel ? `Print ${ledgerLabel} report` : "Print report"}
            title={ledgerLabel ? `Print ${ledgerLabel} report` : "Print report"}
          >
            {isLoadingDetailedReport ? (
              <RefreshCw aria-hidden className="w-3.5 h-3.5 sm:w-4 sm:h-4 motion-safe:animate-spin" />
            ) : (
              <Printer aria-hidden className={`${motion.icon} w-3.5 h-3.5 sm:w-4 sm:h-4`} />
            )}
          </button>

          <DropdownPortal
            isOpen={isDropdownOpen}
            onClose={() => setIsDropdownOpen(false)}
            buttonRef={printButtonRef}
            className="min-w-[140px] sm:min-w-[150px] py-1"
          >
            {/* Summary Report Option */}
            <button
              onClick={handleSummaryReport}
              className="w-full flex items-center gap-2 min-h-9 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-fnh-navy/5 transition-colors group"
            >
              <FileText className="w-3.5 h-3.5 text-fnh-navy group-hover:text-fnh-navy-dark transition-colors" />
              <div>
                <span className="block font-medium text-fnh-navy-dark">
                  Summary
                </span>
                <span className="block text-xs text-slate-500">
                  Quick overview
                </span>
              </div>
            </button>

            {/* Divider */}
            <div className="h-px bg-slate-100 mx-2 my-0.5" />

            {/* Detailed Report Option */}
            {onGenerateDetailedReport && (
              <button
                onClick={handleDetailedReport}
                disabled={isLoadingDetailedReport}
                className="w-full flex items-center gap-2 min-h-9 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-emerald-50 transition-colors disabled:opacity-50 group"
              >
                <List className="w-3.5 h-3.5 text-emerald-600 group-hover:text-emerald-700 transition-colors" />
                <div>
                  <span className="block font-medium text-emerald-700">
                    Detailed
                  </span>
                  <span className="block text-xs text-slate-500">
                    With patient names
                  </span>
                </div>
              </button>
            )}
          </DropdownPortal>
        </div>

        {/* Optional Refresh (hidden on Dashboard where live sync is native) */}
        {showRefreshButton && onRefresh && (
          <button
            onClick={onRefresh}
            disabled={isFetching}
            className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100 transition-colors text-slate-500 hover:text-fnh-navy cursor-pointer disabled:opacity-50"
            aria-label="Refresh"
            title="Refresh"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                isFetching ? "motion-safe:animate-spin" : ""
              }`}
            />
          </button>
        )}
      </div>
    </div>
  );
};

export default CashTrackerHeader;
