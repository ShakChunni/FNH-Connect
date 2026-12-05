"use client";

import React, { useMemo, useState, useCallback } from "react";
import { FileText, FileSpreadsheet, Download } from "lucide-react";
import {
  FloatingActionBar,
  FloatingAction,
} from "@/components/ui/FloatingActionBar";
import { useFilterStore } from "../../../stores/filterStore";
import { AdmissionPatientData } from "../../../types";
import { generateAdmissionsReport } from "../../../utils/generateReport";
import {
  exportAdmissionsToExcel,
  ExportFilterMeta,
} from "../../../utils/exportToExcel";
import { useFetchAdmissionsReportData } from "../../../hooks/useFetchAdmissionsReportData";
import { useFetchDepartments } from "../../../hooks/useFetchDepartments";
import { useFetchDoctors } from "../../../hooks/useFetchDoctors";
import { useNotification } from "@/hooks/useNotification";
import { openPrintPreview, PRINT_POPUP_BLOCKED } from "@/lib/printPreview";
import { buildBDTQueryDateRange } from "@/lib/timezone";

interface ExportActionBarProps {
  data: AdmissionPatientData[];
}

export const ExportActionBar: React.FC<ExportActionBarProps> = ({ data }) => {
  const { showNotification, hideNotification } = useNotification();
  const [isGenerating, setIsGenerating] = useState(false);
  const filters = useFilterStore((state) => state.filters);
  const clearAllFilters = useFilterStore((state) => state.clearAllFilters);
  const getActiveFilterCount = useFilterStore(
    (state) => state.getActiveFilterCount
  );
  const activeCount = getActiveFilterCount();

  // Hook for fetching all data for reports
  const { mutateAsync: fetchReportData } = useFetchAdmissionsReportData();

  // Fetch departments and doctors for filter naming
  const { data: departments = [] } = useFetchDepartments();
  const { data: doctors = [] } = useFetchDoctors();

  // Get department and doctor names for file naming
  const getFilterMeta = useCallback((): ExportFilterMeta => {
    const departmentName = filters.departmentId
      ? departments.find((d) => d.id === filters.departmentId)?.name
      : undefined;
    const doctorName = filters.doctorId
      ? doctors.find((d) => d.id === filters.doctorId)?.fullName
      : undefined;

    return {
      departmentName,
      doctorName,
      status: filters.status,
      startDate: filters.startDate,
      endDate: filters.endDate,
    };
  }, [filters, departments, doctors]);

  // Show only when filters are active
  const shouldShow = activeCount > 0;

  // Helper to fetch all data for report generation
  const fetchAllDataForReport = useCallback(async (): Promise<
    AdmissionPatientData[]
  > => {
    const reportFilters = {
      search: filters.search.length >= 2 ? filters.search : undefined,
      ...buildBDTQueryDateRange(filters.startDate, filters.endDate),
      status: filters.status !== "All" ? filters.status : undefined,
      departmentId: filters.departmentId ?? undefined,
      doctorId: filters.doctorId ?? undefined,
      hasDue: filters.hasDue ?? undefined,
      hasDiscount: filters.hasDiscount ?? undefined,
      isDischarged: filters.isDischarged ?? undefined,
    };

    return await fetchReportData(reportFilters);
  }, [fetchReportData, filters]);

  const handlePdfExport = useCallback(
    async (type: "summary" | "detailed") => {
      const preview = openPrintPreview("Admissions report");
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
        const allData = await fetchAllDataForReport();

        if (allData.length === 0) {
          preview.fail("No records match the selected filters.");
          hideNotification(loadingId);
          showNotification("No data found for the current filters", "error");
          return;
        }

        hideNotification(loadingId);
        loadingId = showNotification(`Generating ${type} report`, "loading");
        await generateAdmissionsReport(allData, type, {
          dateRange: filters.dateRange,
          startDate: filters.startDate,
          endDate: filters.endDate,
          department: filters.departmentId?.toString(),
          status: filters.status,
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

  const handleExcelExport = useCallback(async () => {
    setIsGenerating(true);
    const loadingId = showNotification(
      "Fetching all data for export",
      "loading",
    );
    try {
      const allData = await fetchAllDataForReport();

      if (allData.length === 0) {
        hideNotification(loadingId);
        showNotification("No data found for the current filters", "error");
        return;
      }

      exportAdmissionsToExcel(allData, getFilterMeta());
      hideNotification(loadingId);
      showNotification(
        `Exported ${allData.length} records to Excel`,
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
    getFilterMeta,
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
        onClick: handleExcelExport,
        disabled: isGenerating,
      },
    ],
    [handlePdfExport, handleExcelExport, isGenerating]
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
