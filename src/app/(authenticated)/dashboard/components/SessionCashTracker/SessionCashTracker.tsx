"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowRightLeft } from "lucide-react";
import { isAxiosError } from "axios";
import { useStore } from "zustand";
import { useAuth } from "@/app/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import { canAccessApplicationPath, canAccessPortal, isAdminRole } from "@/lib/roles";
import { api } from "@/lib/axios";
import { openPrintPreview, PRINT_POPUP_BLOCKED } from "@/lib/printPreview";
import { formatBDT, getInclusiveEndDateFromExclusiveUTC } from "@/lib/timezone";
import { createSessionCashStore } from "../../store/useSessionCashStore";
import { sessionCashParams, useSessionCashData } from "../../hooks/useSessionCashData";
import { CashTrackerHeader } from "./CashTrackerHeader";
import { CashLedgerSwitcher } from "./CashLedgerSwitcher";
import { CashTrackerSkeleton } from "./CashTrackerSkeleton";
import { CashTrackerFilters } from "./CashTrackerFilters";
import { CashTrackerSummary } from "./CashTrackerSummary";
import { CashTrackerBreakdown } from "./CashTrackerBreakdown";
import { CashTrackerShifts } from "./CashTrackerShifts";
import { AdminCashTotals, ReceptionistCashBreakdown } from "./AdminCashOverview";
import { generateSessionCashReport } from "./generateCashReport";
import { generateDetailedCashReport } from "./generateDetailedCashReport";
import type { CashLedger, DetailedCashReportData, SessionCashReportData } from "./types";

interface SessionCashTrackerProps {
  isLoading?: boolean;
}

export function SessionCashTracker({ isLoading: dashboardLoading = false }: SessionCashTrackerProps) {
  const { user } = useAuth();
  const { showNotification, hideNotification } = useNotification();
  const [selectedLedger, selectLedger] = useState<CashLedger>("general");
  const [printing, setPrinting] = useState(false);
  const [filterStore] = useState(createSessionCashStore);
  const canViewHsi = !!user && canAccessPortal(user.role, "infertility");
  const canSelectStaff = !!user && isAdminRole(user.role);
  const ledger: CashLedger = canViewHsi ? selectedLedger : "general";
  const isHsi = ledger === "hsi";
  const ledgerLabel = isHsi ? "HSI Center" : "General";
  const filters = useStore(filterStore);
  const options = {
    ledger, datePreset: filters.datePreset, departmentId: filters.departmentId,
    staffId: canSelectStaff ? filters.staffId : null, customDateRange: filters.customDateRange,
  };
  const { data, isFetching, isPlaceholderData, isError, error, refetch } = useSessionCashData(options, user);
  const showSkeleton = dashboardLoading || (isFetching && !data);
  const isReceptionOverview = canSelectStaff && data?.canSelectStaff && data.selectedStaffId === null;
  const errorMessage = isAxiosError(error) && typeof error.response?.data?.error === "string"
    ? error.response.data.error : "Could not load this ledger. Try again.";

  async function printReport(detailed: boolean) {
    if (!data || printing || isFetching) return;
    // Reserve a print window during the click, before the detailed request or logo fetch.
    const preview = openPrintPreview(`${ledgerLabel} cash report`);
    if (!preview) {
      showNotification(PRINT_POPUP_BLOCKED, "error");
      return;
    }
    setPrinting(true);
    const loadingId = showNotification("Preparing cash report…", "loading");
    try {
      let detailedData: DetailedCashReportData | undefined;
      if (detailed) {
        const { data: response } = await api.get<{ success: boolean; data: DetailedCashReportData }>(
          `/dashboard/session-cash/detailed?${sessionCashParams(options)}`,
        );
        if (!response.success) throw new Error("Could not load report data.");
        detailedData = response.data;
      }
      const snapshot = detailedData ?? data;
      const departmentFilter = isHsi ? "HSI Center" : filters.departmentId === "all" ? "All General Departments"
        : filters.departmentId === "admission" ? "All Admission Departments"
        : data.departments.find(department => department.id === filters.departmentId)?.name || "General";
      const report: SessionCashReportData = {
        reportTitle: isHsi ? (detailed ? "DETAILED HSI CASH COLLECTION REPORT" : "HSI CASH COLLECTION REPORT") : undefined,
        brand: isHsi ? "hsi" : "fnh",
        staffName: snapshot.staffName,
        generatedAt: formatBDT(new Date(), "MMM dd, yyyy hh:mm a"),
        periodLabel: snapshot.periodLabel,
        startDate: formatBDT(snapshot.startDate, "MMM dd, yyyy"),
        endDate: formatBDT(getInclusiveEndDateFromExclusiveUTC(snapshot.endDate), "MMM dd, yyyy"),
        departmentFilter,
        totalCollected: snapshot.totalCollected,
        totalRefunded: snapshot.totalRefunded,
        netCash: snapshot.netCash,
        transactionCount: snapshot.transactionCount,
        admittedPatientCount: snapshot.admittedPatientCount,
        transactedPatientCount: snapshot.transactedPatientCount,
        departmentBreakdown: snapshot.departmentBreakdown,
        shifts: snapshot.shifts,
      };
      if (detailedData) await generateDetailedCashReport({ ...report, shifts: detailedData.shifts }, preview);
      else await generateSessionCashReport(report, preview);
      showNotification(`${ledgerLabel} cash report generated`, "success");
    } catch (error) {
      preview.fail();
      showNotification(error instanceof Error ? error.message : "Could not generate the cash report.", "error");
    } finally {
      hideNotification(loadingId);
      setPrinting(false);
    }
  }

  return (
    <section aria-label="Dashboard Cash Tracker" className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <CashTrackerHeader
        ledgerLabel={ledgerLabel}
        adminOverview={canSelectStaff}
        periodLabel={data?.periodLabel ?? "Cash ledger"}
        shiftsCount={data?.shiftsCount ?? 0}
        isFetching={isFetching}
        hasData={!!data && !dashboardLoading}
        isLoadingDetailedReport={printing}
        showRefreshButton={false}
        onGenerateReport={() => void printReport(false)}
        onGenerateDetailedReport={() => void printReport(true)}
      />

      {canViewHsi && (
        <CashLedgerSwitcher ledger={ledger} compact={canSelectStaff} onSelect={value => {
          if (value === ledger) return;
          filters.setDeptDropdownOpen(false);
          selectLedger(value);
        }} />
      )}

      <CashTrackerFilters
        datePreset={filters.datePreset}
        departmentId={filters.departmentId}
        staffId={options.staffId}
        departments={data?.departments ?? []}
        staffOptions={data?.staffOptions ?? []}
        canSelectStaff={canSelectStaff}
        showDepartments={!isHsi}
        isDeptDropdownOpen={filters.isDeptDropdownOpen}
        isDateDropdownOpen={filters.isDateDropdownOpen}
        isCustomRangePickerOpen={filters.isCustomRangePickerOpen}
        customDateRange={filters.customDateRange}
        isFetching={!data && isFetching}
        onStaffSelect={filters.setStaffId}
        onDepartmentSelect={filters.setDepartmentId}
        onDatePresetSelect={filters.setDatePreset}
        onCustomDateRangeSelect={filters.setCustomDateRange}
        onDeptDropdownToggle={() => filters.setDeptDropdownOpen(!filters.isDeptDropdownOpen)}
        onDateDropdownToggle={() => filters.setDateDropdownOpen(!filters.isDateDropdownOpen)}
        onCustomRangePickerToggle={() => filters.setCustomRangePickerOpen(!filters.isCustomRangePickerOpen)}
        onDeptDropdownClose={() => filters.setDeptDropdownOpen(false)}
        onDateDropdownClose={() => filters.setDateDropdownOpen(false)}
        onCustomRangePickerClose={() => filters.setCustomRangePickerOpen(false)}
      />

      {canSelectStaff && options.staffId !== null && (
        <button type="button" onClick={() => filters.setStaffId(null)} className="mb-3 inline-flex min-h-8 items-center gap-1.5 self-start rounded-lg px-1 text-xs font-semibold text-teal-800 hover:underline">
          <ArrowLeft aria-hidden size={14} /> Back to all receptionists
        </button>
      )}

      {showSkeleton ? (
        <CashTrackerSkeleton ledger={ledger} admin={canSelectStaff} team={canSelectStaff && options.staffId === null} />
      ) : !data ? (
        <div role={isError ? "alert" : "status"} className={`mb-3 rounded-2xl px-4 py-5 text-sm ${isError ? "bg-amber-50 text-amber-950" : "bg-slate-50 text-slate-600"}`}>
          {isError ? errorMessage : "Choose a date range to view collections."}
          {isError && <button type="button" onClick={() => void refetch()} className="ml-2 font-semibold underline">Retry</button>}
        </div>
      ) : (
        <div
          className={`transition-opacity duration-150 ${
            isPlaceholderData && isFetching ? "opacity-65" : "opacity-100"
          }`}
        >
          {canSelectStaff ? <AdminCashTotals data={data} showAdmitted={!isHsi} /> : <CashTrackerSummary
            ledger={ledger}
            netCash={data.netCash}
            totalCollected={data.totalCollected}
            totalRefunded={data.totalRefunded}
            transactionCount={data.transactionCount}
            admittedPatientCount={isHsi ? undefined : data.admittedPatientCount}
          />}
          {!isHsi && (
            <CashTrackerBreakdown
              departmentBreakdown={data.departmentBreakdown}
              admittedPatientCount={data.admittedPatientCount}
            />
          )}
          {!!data.transferNet && isHsi && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-clinic-hsi-line bg-clinic-hsi-soft px-3 py-2.5 text-xs text-clinic-hsi-ink">
              <ArrowRightLeft aria-hidden size={15} className="mt-0.5 shrink-0" />
              <p><strong>৳{data.transferNet.toLocaleString("en-BD", { maximumFractionDigits: 2 })} net moved from General.</strong> Already reflected above.</p>
            </div>
          )}
          {!isReceptionOverview && data.transactionCount === 0 && data.totalRefunded === 0 && (
            <p className="mb-3 text-xs text-slate-600">No {ledgerLabel} collections or refunds for this staff member and period.</p>
          )}
          {isReceptionOverview ? (
            <ReceptionistCashBreakdown rows={data.receptionistBreakdown} showAdmitted={!isHsi} onSelect={filters.setStaffId} />
          ) : (
            <CashTrackerShifts key={`${ledger}-${data.selectedStaffId}`} shifts={data.shifts} />
          )}
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-4">
        {canSelectStaff && (
          <Link href={isHsi ? "/admin/infertility-cash-tracking" : "/admin/cash-tracking"} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-teal-800 hover:underline">
            Open full {ledgerLabel} cash tracking <ArrowRight aria-hidden size={13} />
          </Link>
        )}
        {user && canAccessApplicationPath(user.role, "general", "/cash-handover") &&
          <Link href="/cash-handover?portal=general" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-1 text-xs font-medium text-teal-800 hover:underline">
            Cash Handover <ArrowRight aria-hidden size={13} />
          </Link>}
      </div>
    </section>
  );
}

export default SessionCashTracker;
