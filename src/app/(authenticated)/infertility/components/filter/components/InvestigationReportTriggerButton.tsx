"use client";

import React, { useRef, useState } from "react";
import { FileText, BarChart3, FileSpreadsheet, Loader2, DollarSign } from "lucide-react";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { useNotification } from "@/hooks/useNotification";
import { useFetchInfertilityTestReport } from "../../../hooks/useFetchInfertilityTestReport";
import { generateInfertilityInvestigationReport } from "../../../utils/generateInvestigationReport";
import { openPrintPreview, PRINT_POPUP_BLOCKED } from "@/lib/printPreview";
import { exportInvestigationsToCSV, exportInvestigationsToExcel } from "../../../utils/exportToCSV";
import { useAuth } from "@/app/AuthContext";
import { useInfertilityTestFilterStore } from "../../../stores/testFilterStore";
import { buildBDTQueryDateRange } from "@/lib/timezone";
import { clinicalDateRange } from "@/lib/clinicalSpreadsheet";

interface ReportTriggerButtonProps {
  disabled?: boolean;
  recordCount?: number;
}

/**
 * Report Trigger Button for HSI Center Investigations
 * Handles PDF reports and spreadsheet downloads
 */
export const InvestigationReportTriggerButton: React.FC<ReportTriggerButtonProps> = ({
  disabled = false,
  recordCount = 0,
}) => {
  const { user } = useAuth();
  const { showNotification, hideNotification } = useNotification();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  
  const filters = useInfertilityTestFilterStore((state) => state.filters);
  const { mutateAsync: fetchReportData } = useFetchInfertilityTestReport();
  const dateRangeParams = buildBDTQueryDateRange(filters.startDate, filters.endDate);

  const handleGenerateReport = async (type: "summary" | "detailed" | "financial" | "csv" | "excel") => {
    if (recordCount === 0) {
      showNotification("No records to export", "error");
      return;
    }

    const isPdf = type !== "csv" && type !== "excel";
    const preview = isPdf ? openPrintPreview("HSI investigation report") : null;
    if (isPdf && !preview) {
      showNotification(PRINT_POPUP_BLOCKED, "error");
      return;
    }
    setIsOpen(false);
    setIsGenerating(true);
    const loadingId = showNotification(`Preparing ${type} report`, "loading");

    try {
      const scope = {
        search: filters.search,
        ...dateRangeParams,
        status: filters.status,
        testNames: filters.testNames,
        orderedById: filters.orderedById || undefined,
        doneById: filters.doneById || undefined,
      };
      const data = await fetchReportData(scope);

      if (!data || data.length === 0) {
        preview?.fail("No records match the selected filters.");
        hideNotification(loadingId);
        showNotification("No data found for the selected filters", "error");
        return;
      }

      if (type === "csv") {
        exportInvestigationsToCSV(data);
      } else if (type === "excel") {
        await exportInvestigationsToExcel(data, scope);
      } else {
        await generateInfertilityInvestigationReport(
          data,
          type === "financial" ? "summary" : type, // financial uses summary layout but logic is same
          {
            startDate: filters.startDate,
            endDate: filters.endDate,
            dateRange: filters.dateRange,
          },
          user?.fullName || "Staff",
          preview ?? undefined,
        );
      }

      hideNotification(loadingId);
      showNotification(
        type === "excel" || type === "csv"
          ? `Exported ${data.length} records to ${type === "excel" ? "Excel" : "CSV"}`
          : `${type.charAt(0).toUpperCase() + type.slice(1)} report generated successfully`,
        "success",
      );
    } catch (error) {
      preview?.fail();
      console.error("Report generation failed:", error);
      hideNotification(loadingId);
      showNotification("Failed to generate report. Please try again.", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled || isGenerating}
        className="relative flex items-center justify-center gap-2 h-full w-full sm:w-auto px-4 sm:px-5 
          bg-white border border-slate-200 rounded-full
          text-slate-600 text-sm font-medium
          hover:bg-slate-50 hover:border-emerald-600 hover:text-emerald-700
          transition-colors duration-200 
          disabled:opacity-50 disabled:cursor-not-allowed
          cursor-pointer shadow-sm "
      >
        {isGenerating ? (
          <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
        ) : (
          <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
        )}
        <span>{isGenerating ? "Generating..." : "Report"}</span>
      </button>

      <DropdownPortal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        buttonRef={buttonRef}
        className="min-w-[240px]"
      >
        <div className="py-2">
          <div className="px-3 py-2 text-2xs font-bold text-slate-500 uppercase tracking-wider">
            Investigation Reports
          </div>

          <button
            onClick={() => handleGenerateReport("summary")}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <BarChart3 className="w-4 h-4 text-indigo-500" />
            <div className="text-left">
              <div className="font-medium">Summary Report</div>
              <div className="text-xs text-slate-500">Overview & test counts</div>
            </div>
          </button>

          <button
            onClick={() => handleGenerateReport("financial")}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <DollarSign className="w-4 h-4 text-emerald-500" />
            <div className="text-left">
              <div className="font-medium">Financial Report</div>
              <div className="text-xs text-slate-500">Revenue & collection stats</div>
            </div>
          </button>

          <button
            onClick={() => handleGenerateReport("detailed")}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <FileText className="w-4 h-4 text-blue-500" />
            <div className="text-left">
              <div className="font-medium">Detailed Report</div>
              <div className="text-xs text-slate-500">Full investigation records</div>
            </div>
          </button>

          <div className="my-2 border-t border-slate-100" />

          <button
            onClick={() => handleGenerateReport("excel")}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <div className="text-left">
              <div className="font-medium">Export to Excel</div>
              <div className="text-xs text-slate-500">{clinicalDateRange(dateRangeParams)} · Current filters</div>
            </div>
          </button>

          <button
            onClick={() => handleGenerateReport("csv")}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <div className="text-left">
              <div className="font-medium">Export to CSV</div>
              <div className="text-xs text-slate-500">Open in Excel/Sheets</div>
            </div>
          </button>
        </div>
      </DropdownPortal>
    </>
  );
};
