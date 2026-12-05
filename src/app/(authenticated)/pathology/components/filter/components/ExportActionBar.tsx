"use client";

import React, { useMemo, useState, useCallback } from "react";
import { FileText, FileSpreadsheet, Download } from "lucide-react";
import {
  FloatingActionBar,
  FloatingAction,
} from "@/components/ui/FloatingActionBar";
import { usePathologyFilterStore } from "../../../stores";
import { PathologyPatientData } from "../../../types";
import { generatePathologyReport } from "../../../utils/generateReport";
import { exportPathologyToCSV, exportPathologyToExcel } from "../../../utils/exportToCSV";
import { useFetchPathologyReportData } from "../../../hooks/useFetchPathologyReportData";
import { transformPathologyPatients } from "../../../utils/dataTransformers";
import { useNotification } from "@/hooks/useNotification";
import { openPrintPreview, PRINT_POPUP_BLOCKED } from "@/lib/printPreview";
import { buildBDTQueryDateRange } from "@/lib/timezone";

interface ExportActionBarProps {
  data: PathologyPatientData[];
}

export const ExportActionBar: React.FC<ExportActionBarProps> = ({ data }) => {
  const { showNotification, hideNotification } = useNotification();
  const [isGenerating, setIsGenerating] = useState(false);
  const filters = usePathologyFilterStore((state) => state.filters);
  const clearAllFilters = usePathologyFilterStore(
    (state) => state.clearAllFilters
  );
  const getActiveFilterCount = usePathologyFilterStore(
    (state) => state.getActiveFilterCount
  );
  const activeCount = getActiveFilterCount();

  // Hook for fetching all data for reports
  const { mutateAsync: fetchReportData } = useFetchPathologyReportData();

  // Show only when filters are active
  const shouldShow = activeCount > 0;

  // Helper to fetch all data for report generation
  const fetchAllDataForReport = useCallback(async () => {
    const reportFilters = {
      search: filters.search.length >= 2 ? filters.search : undefined,
      ...buildBDTQueryDateRange(filters.startDate, filters.endDate),
      status: filters.status !== "All" ? filters.status : undefined,
      orderedById: filters.orderedById ?? undefined,
      doneById: filters.doneById ?? undefined,
      testNames: filters.testNames.length > 0 ? filters.testNames : undefined,
      hasDue: filters.hasDue ?? undefined,
      hasDiscount: filters.hasDiscount ?? undefined,
    };

    const rawData = await fetchReportData(reportFilters);
    return { allData: transformPathologyPatients(rawData), reportFilters };
  }, [fetchReportData, filters]);

  const handlePdfExport = useCallback(
    async (type: "summary" | "detailed") => {
      const preview = openPrintPreview("Pathology report");
      if (!preview) {
        showNotification(PRINT_POPUP_BLOCKED, "error");
        return;
      }
      setIsGenerating(true);
      let loadingId = showNotification(
        "Fetching all data for report",
        "loading",
      );
      try {
        const { allData } = await fetchAllDataForReport();

        if (allData.length === 0) {
          preview.fail("No records match the selected filters.");
          hideNotification(loadingId);
          showNotification("No data found for the current filters", "error");
          return;
        }

        hideNotification(loadingId);
        loadingId = showNotification(`Generating ${type} report`, "loading");
        await generatePathologyReport(allData, type, {
          dateRange: filters.dateRange,
          startDate: filters.startDate,
          endDate: filters.endDate,
          status: filters.status,
          orderedById: filters.orderedById,
          doneById: filters.doneById,
          testNames: filters.testNames,
        }, preview);
        hideNotification(loadingId);
        showNotification(
          `${
            type === "summary" ? "Summary" : "Detailed"
          } report generated with ${allData.length} records`,
          "success",
        );
      } catch (error) {
        preview.fail();
        hideNotification(loadingId);
        showNotification("Failed to generate report", "error");
        console.error("Report generation failed:", error);
      } finally {
        setIsGenerating(false);
      }
    },
    [
      fetchAllDataForReport,
      filters,
      hideNotification,
      showNotification,
    ]
  );

  const handleSpreadsheetExport = useCallback(async (format: "Excel" | "CSV") => {
    setIsGenerating(true);
    const loadingId = showNotification(
      "Fetching all data for export",
      "loading",
    );
    try {
      const { allData, reportFilters } = await fetchAllDataForReport();

      if (allData.length === 0) {
        hideNotification(loadingId);
        showNotification("No data found for the current filters", "error");
        return;
      }

      if (format === "Excel") await exportPathologyToExcel(allData, reportFilters);
      else exportPathologyToCSV(allData);
      hideNotification(loadingId);
      showNotification(
        `Exported ${allData.length} records to ${format}`,
        "success",
      );
    } catch (error) {
      hideNotification(loadingId);
      showNotification("Failed to export data", "error");
      console.error("Export failed:", error);
    } finally {
      setIsGenerating(false);
    }
  }, [
    fetchAllDataForReport,
    hideNotification,
    showNotification,
  ]);

  const actions: FloatingAction[] = useMemo(
    () => [
      {
        label: isGenerating ? "Generating..." : "PDF Summary Report",
        icon: <FileText className="w-4 h-4" />,
        onClick: () => handlePdfExport("summary"),
        disabled: isGenerating,
      },
      {
        label: isGenerating ? "Generating..." : "PDF Detailed Report",
        icon: <Download className="w-4 h-4" />,
        onClick: () => handlePdfExport("detailed"),
        disabled: isGenerating,
      },
      {
        label: isGenerating ? "Exporting..." : "Export to Excel",
        icon: <FileSpreadsheet className="w-4 h-4" />,
        onClick: () => handleSpreadsheetExport("Excel"),
        disabled: isGenerating,
      },
      {
        label: isGenerating ? "Exporting..." : "Export to CSV",
        icon: <FileSpreadsheet className="w-4 h-4" />,
        onClick: () => handleSpreadsheetExport("CSV"),
        disabled: isGenerating,
      },
    ],
    [handlePdfExport, handleSpreadsheetExport, isGenerating]
  );

  if (!shouldShow) return null;

  return (
    <FloatingActionBar
      selectedCount={activeCount}
      itemLabel="filter"
      onClearSelection={clearAllFilters}
      actions={actions}
      className="max-w-2xl"
    />
  );
};
