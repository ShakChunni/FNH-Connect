"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowRightLeft, Baby, Building2 } from "lucide-react";
import { isAxiosError } from "axios";
import { useStore } from "zustand";
import { useAuth } from "@/app/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import { canAccessApplicationPath, canAccessPortal, isAdminRole } from "@/lib/roles";
import { api } from "@/lib/axios";
import { formatBDT, getInclusiveEndDateFromExclusiveUTC } from "@/lib/timezone";
import { createSessionCashStore } from "../../store/useSessionCashStore";
import { sessionCashParams, useSessionCashData } from "../../hooks/useSessionCashData";
import { CashTrackerHeader } from "./CashTrackerHeader";
import { CashTrackerFilters } from "./CashTrackerFilters";
import { CashTrackerSummary } from "./CashTrackerSummary";
import { CashTrackerBreakdown } from "./CashTrackerBreakdown";
import { CashTrackerShifts } from "./CashTrackerShifts";
import { AdminCashTotals, ReceptionistCashBreakdown } from "./AdminCashOverview";
import { generateSessionCashReport } from "./generateCashReport";
import { generateDetailedCashReport } from "./generateDetailedCashReport";
import { HSI_CASH_REPORT_BRANDING } from "./branding";
import type { CashLedger, DetailedCashReportData, SessionCashReportData } from "./types";

interface SessionCashTrackerProps {
  isLoading?: boolean;
}

const switches = [
  { value: "general", name: "General", icon: Building2 },
  { value: "hsi", name: "HSI Cash", icon: Baby },
] as const;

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
  const { data, isFetching, isLoading, isError, error, refetch } = useSessionCashData(options, user);
  const isReceptionOverview = canSelectStaff && data?.canSelectStaff && data.selectedStaffId === null;
  const errorMessage = isAxiosError(error) && typeof error.response?.data?.error === "string"
    ? error.response.data.error : "Could not load this ledger. Try again.";

  async function printReport(detailed: boolean) {
    if (!data || printing || isFetching) return;
    // Reserve a print window during the click, before the detailed request or logo fetch.
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      showNotification("Allow pop-ups for this site, then print the report again.", "error");
      return;
    }
    if (printWindow.document.body) printWindow.document.body.textContent = `Preparing ${ledgerLabel} cash report…`;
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
        branding: isHsi ? HSI_CASH_REPORT_BRANDING : undefined,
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
      if (detailedData) await generateDetailedCashReport({ ...report, shifts: detailedData.shifts }, printWindow);
      else await generateSessionCashReport(report, printWindow);
      showNotification(`${ledgerLabel} cash report generated`, "success");
    } catch (error) {
      printWindow.close();
      showNotification(error instanceof Error ? error.message : "Could not generate the cash report.", "error");
    } finally {
      hideNotification(loadingId);
      setPrinting(false);
    }
  }

  return (
    <section aria-label="Dashboard Cash Tracker" className="flex h-full min-w-0 flex-col rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <CashTrackerHeader
        key={ledger}
        ledgerLabel={ledgerLabel}
        adminOverview={canSelectStaff}
        periodLabel={data?.periodLabel ?? "Cash ledger"}
        shiftsCount={data?.shiftsCount ?? 0}
        isFetching={isFetching}
        hasData={!!data && !dashboardLoading}
        isLoadingDetailedReport={printing}
        onGenerateReport={() => void printReport(false)}
        onGenerateDetailedReport={() => void printReport(true)}
        onRefresh={() => void refetch()}
      />

      {canViewHsi && <div className={`mb-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 ${canSelectStaff ? "sm:max-w-72" : ""}`} role="group" aria-label="Cash ledger">
        {switches.map(({ value, name, icon: Icon }) =>
          <button key={value} type="button" aria-pressed={ledger === value}
            onClick={() => { filters.setDeptDropdownOpen(false); selectLedger(value); }}
            className={`flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-sm ${
              ledger !== value ? "text-slate-600 hover:bg-white/75 hover:text-slate-900"
                : value === "hsi" ? "bg-emerald-950 text-white shadow-sm" : "bg-slate-900 text-white shadow-sm"
            }`}>
            <Icon aria-hidden size={15} className="shrink-0" />{name}
          </button>,
        )}
      </div>}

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
        isFetching={isFetching}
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

      {dashboardLoading || (isLoading && !data) ? (
        <div role="status" className="mb-3 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-7 text-center text-xs text-slate-600">Loading {ledgerLabel} cash…</div>
      ) : !data ? (
        <div role={isError ? "alert" : "status"} className={`mb-3 rounded-2xl px-4 py-5 text-sm ${isError ? "bg-amber-50 text-amber-950" : "bg-slate-50 text-slate-600"}`}>
          {isError ? errorMessage : "Choose a date range to view collections."}
          {isError && <button type="button" onClick={() => void refetch()} className="ml-2 font-semibold underline">Retry</button>}
        </div>
      ) : (
        <>
          {canSelectStaff ? <AdminCashTotals data={data} /> : <CashTrackerSummary
            ledger={ledger}
            netCash={data.netCash}
            totalCollected={data.totalCollected}
            totalRefunded={data.totalRefunded}
            transactionCount={data.transactionCount}
          />}
          {!!data.transferNet && isHsi && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-2.5 text-xs text-emerald-950">
              <ArrowRightLeft aria-hidden size={15} className="mt-0.5 shrink-0" />
              <p><strong>৳{data.transferNet.toLocaleString("en-BD", { maximumFractionDigits: 2 })} net moved from General.</strong> Already reflected above.</p>
            </div>
          )}
          {!isReceptionOverview && data.transactionCount === 0 && data.totalRefunded === 0 && (
            <p className="mb-3 text-xs text-slate-600">No {ledgerLabel} collections or refunds for this staff member and period.</p>
          )}
          {isReceptionOverview ? (
            <ReceptionistCashBreakdown rows={data.receptionistBreakdown} onSelect={filters.setStaffId} />
          ) : (
            <CashTrackerShifts key={`${ledger}-${data.selectedStaffId}`} shifts={data.shifts} />
          )}
          {!isHsi && <CashTrackerBreakdown departmentBreakdown={data.departmentBreakdown} />}
        </>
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
