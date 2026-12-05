"use client";

import React, { useRef, useState, useMemo } from "react";
import { FileText, BarChart3, Loader2 } from "lucide-react";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { useNotification } from "@/hooks/useNotification";
import { useFetchInfertilityReportData } from "../../hooks";
import { generateInfertilityReport } from "../../utils/generateReport";
import { generateInfertilitySummaryReport } from "../../utils/generateSummaryReport";
import { normalizePatientData } from "@/components/form-sections/utils/dataUtils";
import { useAuth } from "@/app/AuthContext";
import { useFilterValues } from "../../stores";
import { buildBDTQueryDateRange } from "@/lib/timezone";
import { openPrintPreview, PRINT_POPUP_BLOCKED } from "@/lib/printPreview";

interface ReportTriggerButtonProps {
  disabled?: boolean;
  recordCount?: number;
}

/**
 * Report Trigger Button for HSI Center
 * Pill-shaped button with dropdown for report generation options
 */
export const ReportTriggerButton: React.FC<ReportTriggerButtonProps> = ({
  disabled = false,
  recordCount = 0,
}) => {
  const { user } = useAuth();
  const { showNotification, hideNotification } = useNotification();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const patientFilterValues = useFilterValues();

  const patientReportFilters = useMemo(
    () => ({
      search:
        patientFilterValues.search.length >= 2
          ? patientFilterValues.search
          : undefined,
      ...buildBDTQueryDateRange(
        patientFilterValues.startDate,
        patientFilterValues.endDate
      ),
      testNames:
        patientFilterValues.testNames.length > 0
          ? patientFilterValues.testNames
          : undefined,
    }),
    [patientFilterValues]
  );

  const { refetch } = useFetchInfertilityReportData({ filters: patientReportFilters });

  const generateReport = async (type: "summary" | "detailed") => {
    if (recordCount === 0) {
      showNotification("No records to export", "error");
      return;
    }
    const preview = openPrintPreview(type === "summary" ? "HSI patient summary" : "Detailed HSI patient report");
    if (!preview) {
      showNotification(PRINT_POPUP_BLOCKED, "error");
      return;
    }
    setIsOpen(false);
    setIsGenerating(true);
    const loadingId = showNotification("Fetching filtered patient data for report", "loading");
    try {
      const result = await refetch({ throwOnError: true });
      const records = normalizePatientData(result.data ?? []);
      if (records.length === 0) {
        preview.fail("No records match the selected filters.");
        showNotification("No data found for the selected filters", "error");
        return;
      }

      const staffName = user?.fullName || "Staff";
      if (type === "detailed" && records.length === 1) {
        await generateInfertilityReport(records[0], staffName, preview);
      } else {
        await generateInfertilitySummaryReport(records, staffName, type === "detailed", {
          dateRange: patientFilterValues.dateRange,
          startDate: patientFilterValues.startDate,
          endDate: patientFilterValues.endDate,
        }, preview);
      }
      showNotification("Report generated successfully", "success");
    } catch (error) {
      preview.fail();
      console.error("HSI patient report failed:", error);
      showNotification("Failed to generate patient report", "error");
    } finally {
      hideNotification(loadingId);
      setIsGenerating(false);
    }
  };

  const isLoading = isGenerating;

  return (
    <>
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled || isLoading}
        className="relative flex items-center justify-center gap-2 h-full w-full sm:w-auto px-4 sm:px-5 
          bg-white border border-slate-200 rounded-full
          text-slate-600 text-sm font-medium
          hover:bg-slate-50 hover:border-emerald-600 hover:text-emerald-700
          transition-colors duration-200 
          disabled:opacity-50 disabled:cursor-not-allowed
          cursor-pointer shadow-sm "
        aria-label="Generate reports"
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
        ) : (
          <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
        )}
        <span>{isLoading ? "Generating..." : "Report"}</span>
      </button>

      <DropdownPortal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        buttonRef={buttonRef}
        className="min-w-[220px]"
      >
        <div className="py-2">
          <div className="px-3 py-2 text-2xs font-bold text-slate-500 uppercase tracking-wider">
            Generate Report
          </div>

          <button
            onClick={() => void generateReport("summary")}
            disabled={recordCount === 0}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 
              hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <BarChart3 className="w-4 h-4 text-indigo-500" />
            <div className="text-left">
              <div className="font-medium">Summary Report</div>
              <div className="text-xs text-slate-500">
                Overview stats & counts
              </div>
            </div>
          </button>

          <button
            onClick={() => void generateReport("detailed")}
            disabled={recordCount === 0}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 
              hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-4 h-4 text-emerald-500" />
            <div className="text-left">
              <div className="font-medium">Detailed Report</div>
              <div className="text-xs text-slate-500">Full patient details</div>
            </div>
          </button>

          {recordCount > 0 && (
            <>
              <div className="my-2 border-t border-slate-100" />
              <div className="px-4 py-2 text-xs text-slate-500">
                {recordCount} {recordCount === 1 ? "record" : "records"}{" "}
                available
              </div>
            </>
          )}
        </div>
      </DropdownPortal>
    </>
  );
};

export default ReportTriggerButton;
