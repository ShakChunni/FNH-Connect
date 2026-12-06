"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PageHeader } from "@/components/ui/PageHeader";
import { WorkspaceAction } from "@/components/ui/WorkspaceControls";
import iconMotion from "@/components/ui/icon-motion.module.css";
import {
  Pill,
  Search,
  TrendingUp,
  AlertTriangle,
  Package,
  ShoppingCart,
  Plus,
  ClipboardList,
  Settings,
  Layers,
  ChevronDown,
  ChevronRight,
  Building2,
  Check,
  CalendarDays,
  ShieldCheck,
  X,
} from "lucide-react";
import { SPRING } from "@/lib/motion";
import { useAuth } from "@/app/AuthContext";
import { useNotification } from "@/hooks/useNotification";
import { openPrintPreview, PRINT_POPUP_BLOCKED } from "@/lib/printPreview";
import { isAdminRole } from "@/lib/roles";
import { useFetchMedicineStats, useFetchMedicineGroups, useFetchMedicineReport } from "./hooks";
import {
  useUIStore,
  useMedicineFilterStore,
  usePurchaseFilterStore,
  useSaleFilterStore,
} from "./stores";
import { useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { formatBDT } from "@/lib/timezone";
import { format } from "date-fns";
import {
  AddPurchaseModal,
  AddSaleModal,
  AddMedicineModal,
  EditMedicineModal,
  AddCompanyModal,
  AddGroupModal,
  EditGroupModal,
  EditCompanyModal,
  ManageMedicinePackagesModal,
} from "./components/modals";
import {
  MedicineTable,
  GroupTable,
  CompanyTable,
  PurchaseTable,
  SaleTable,
  ActivityTable,
} from "./components/shared";
import {
  MedicineReportHeader,
  exportMedicineInventoryToExcel,
  generateMedicineInventoryReport,
  generateDetailedMedicineInventoryReport,
} from "./components/reports";
import type {
  MedicineInventoryReport,
} from "./types";
import type {
  MedicineReportInput,
  MedicineReportMode,
  MedicineReportTarget,
} from "./components/reports/types";
import { MEDICINE_REPORT_TARGET_LABELS } from "./components/reports/types";
import { getMedicineDisplayName } from "./utils/medicineDisplay";

// Manage Dropdown — clean way to access Add Medicine/Group/Company
const ManageDropdown: React.FC<{
  canManagePackages: boolean;
  openModal: (
    type: "addMedicine" | "addGroup" | "addCompany" | "managePackages",
    data?: Record<string, unknown>,
  ) => void;
}> = ({ canManagePackages, openModal }) => {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex h-10 items-center gap-2 px-3.5 bg-white rounded-xl text-xs sm:text-sm font-semibold text-slate-700 transition-colors border shadow-2xs whitespace-nowrap",
          isOpen
            ? "border-clinic ring-2 ring-clinic/15 text-clinic-ink"
            : "border-slate-200 hover:border-clinic-line hover:bg-clinic-soft/50 hover:text-clinic-ink",
        )}
      >
        <Settings className="w-4 h-4 text-clinic" />
        <span>Manage</span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-slate-400 transition-transform duration-200",
            isOpen && "rotate-180 text-clinic",
          )}
        />
      </button>

      <DropdownPortal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        buttonRef={buttonRef}
        matchButtonWidth={false}
        className="min-w-[215px]"
      >
        <div role="menu" className="p-1.5 space-y-0.5">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              openModal("addMedicine");
              setIsOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink transition-colors whitespace-nowrap"
          >
            <span className="grid size-6 place-items-center rounded-md bg-clinic-tint text-clinic-ink">
              <Plus className="w-3.5 h-3.5" />
            </span>
            Add Medicine
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              openModal("addGroup");
              setIsOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink transition-colors whitespace-nowrap"
          >
            <span className="grid size-6 place-items-center rounded-md bg-sky-50 text-sky-700">
              <Plus className="w-3.5 h-3.5" />
            </span>
            Add Group
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              openModal("addCompany");
              setIsOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink transition-colors whitespace-nowrap"
          >
            <span className="grid size-6 place-items-center rounded-md bg-emerald-50 text-emerald-700">
              <Plus className="w-3.5 h-3.5" />
            </span>
            Add Company
          </button>
          {canManagePackages && (
            <>
              <div className="my-1 h-px bg-slate-100" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  openModal("managePackages");
                  setIsOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink transition-colors whitespace-nowrap"
              >
                <span className="grid size-6 place-items-center rounded-md bg-indigo-50 text-indigo-700">
                  <Package className="w-3.5 h-3.5" />
                </span>
                Medicine Packages
              </button>
            </>
          )}
        </div>
      </DropdownPortal>
    </div>
  );
};

const GroupFilterDropdown: React.FC<{
  value?: number | null;
  onChange: (value: number | null) => void;
}> = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { data: groups = [] } = useFetchMedicineGroups(true);

  const selectedGroupLabel =
    value && groups.find((group) => group.id === value)?.name
      ? groups.find((group) => group.id === value)?.name
      : "All Groups";

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex h-10 items-center justify-between gap-2 min-w-[168px] px-3.5 bg-white rounded-xl text-xs sm:text-sm font-semibold transition-colors border shadow-2xs",
          isOpen
            ? "border-clinic ring-2 ring-clinic/15 text-clinic-ink"
            : value
              ? "border-clinic-line bg-clinic-soft/40 text-clinic-ink"
              : "border-slate-200 text-slate-700 hover:border-clinic-line hover:bg-clinic-soft/40",
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-3.5 h-3.5 text-clinic shrink-0" />
          <span className="truncate">{selectedGroupLabel}</span>
        </div>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0",
            isOpen && "rotate-180 text-clinic",
          )}
        />
      </button>

      <DropdownPortal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        buttonRef={buttonRef}
        className="w-52"
      >
        <div role="listbox" className="p-1 max-h-64 overflow-y-auto">
          <button
            type="button"
            role="option"
            aria-selected={!value}
            onClick={() => {
              onChange(null);
              setIsOpen(false);
            }}
            className={cn(
              "w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs font-semibold transition-colors",
              !value
                ? "bg-clinic text-white"
                : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink",
            )}
          >
            <span>All Groups</span>
            {!value && <Check className="w-3.5 h-3.5 shrink-0" />}
          </button>
          {groups.map((group) => (
            <button
              key={group.id}
              type="button"
              role="option"
              aria-selected={value === group.id}
              onClick={() => {
                onChange(group.id);
                setIsOpen(false);
              }}
              className={cn(
                "mt-0.5 w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs font-semibold transition-colors",
                value === group.id
                  ? "bg-clinic text-white"
                  : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink",
              )}
            >
              <span className="truncate">{group.name}</span>
              {value === group.id && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>
          ))}
        </div>
      </DropdownPortal>
    </div>
  );
};

const MedicineInventoryPage = () => {
  const DHAKA_UTC_OFFSET_HOURS = 6;

  const getDhakaBoundaryIso = React.useCallback(
    (date: Date, boundary: "start" | "end") => {
      const year = date.getFullYear();
      const month = date.getMonth();
      const day = date.getDate();

      const hour = boundary === "start" ? 0 : 23;
      const minute = boundary === "start" ? 0 : 59;
      const second = boundary === "start" ? 0 : 59;
      const millisecond = boundary === "start" ? 0 : 999;

      const utcTimestamp =
        Date.UTC(year, month, day, hour, minute, second, millisecond) -
        DHAKA_UTC_OFFSET_HOURS * 60 * 60 * 1000;

      return new Date(utcTimestamp).toISOString();
    },
    [],
  );

  const {
    activeTab,
    setActiveTab,
    openModal,
    activeModal,
    closeModal,
    modalData,
  } = useUIStore();
  const { filters, setFilter, resetFilters } = useMedicineFilterStore();
  const { setFilter: setPurchaseFilter } = usePurchaseFilterStore();
  const { setFilter: setSaleFilter } = useSaleFilterStore();
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const [showLeftIndicator, setShowLeftIndicator] = useState(false);
  const [showRightIndicator, setShowRightIndicator] = useState(false);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  // Local search state for immediate input feedback
  const [searchTerm, setSearchTerm] = useState(filters.search || "");
  const debouncedSearch = useDebounce(searchTerm, 500);

  const startDateIso = React.useMemo(() => {
    if (!startDate) return undefined;
    return getDhakaBoundaryIso(startDate, "start");
  }, [startDate, getDhakaBoundaryIso]);

  const endDateIso = React.useMemo(() => {
    if (!endDate) return undefined;
    return getDhakaBoundaryIso(endDate, "end");
  }, [endDate, getDhakaBoundaryIso]);

  const { user } = useAuth();
  const { showNotification, hideNotification } = useNotification();
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  // Report data is fetched on-demand when the user clicks print
  const { refetch: refetchReport } = useFetchMedicineReport(
    startDateIso,
    endDateIso,
    false,
  );

  // Sync debounced search to active tab store
  useEffect(() => {
    if (activeTab === "medicines") {
      setFilter("search", debouncedSearch);
      setFilter("page", 1);
      return;
    }

    if (activeTab === "purchases") {
      setPurchaseFilter("search", debouncedSearch);
      setPurchaseFilter("page", 1);
      return;
    }

    if (activeTab === "sales") {
      setSaleFilter("search", debouncedSearch);
      setSaleFilter("page", 1);
    }
  }, [activeTab, debouncedSearch, setFilter, setPurchaseFilter, setSaleFilter]);

  useEffect(() => {
    setFilter("startDate", startDateIso);
    setFilter("endDate", endDateIso);
    setFilter("page", 1);

    setPurchaseFilter("startDate", startDateIso);
    setPurchaseFilter("endDate", endDateIso);
    setPurchaseFilter("page", 1);

    setSaleFilter("startDate", startDateIso);
    setSaleFilter("endDate", endDateIso);
    setSaleFilter("page", 1);
  }, [startDateIso, endDateIso, setFilter, setPurchaseFilter, setSaleFilter]);

  const { data, isLoading } = useFetchMedicineStats(startDateIso, endDateIso);

  const stats = data?.stats;
  const lowStockItems = data?.lowStockItems || [];

  useEffect(() => {
    const element = tabsScrollRef.current;
    if (!element) return;

    const updateIndicators = () => {
      const maxScrollLeft = element.scrollWidth - element.clientWidth;
      setShowLeftIndicator(element.scrollLeft > 8);
      setShowRightIndicator(maxScrollLeft - element.scrollLeft > 8);
    };

    updateIndicators();
    element.addEventListener("scroll", updateIndicators, { passive: true });
    window.addEventListener("resize", updateIndicators);

    return () => {
      element.removeEventListener("scroll", updateIndicators);
      window.removeEventListener("resize", updateIndicators);
    };
  }, []);

  const tabConfig = [
    { id: "activity" as const, label: "Activity", icon: ClipboardList },
    { id: "purchases" as const, label: "Purchases", icon: TrendingUp },
    { id: "sales" as const, label: "Sales", icon: ShoppingCart },
    { id: "medicines" as const, label: "Medicines", icon: Pill },
    { id: "groups" as const, label: "Groups", icon: Layers },
    { id: "companies" as const, label: "Companies", icon: Building2 },
  ];

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency: "BDT",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatSelectedDate = useCallback((date: Date): string => {
    return format(date, "MMM dd, yyyy");
  }, []);

  const getPeriodLabel = useCallback((): string => {
    if (startDate && endDate) {
      return `${formatSelectedDate(startDate)} - ${formatSelectedDate(endDate)}`;
    }
    return "All Time";
  }, [endDate, formatSelectedDate, startDate]);

  const buildReportInput = useCallback(
    (
      report: MedicineInventoryReport,
      target: MedicineReportTarget,
    ): MedicineReportInput => ({
      report,
      target,
      generatedAt: formatBDT(new Date(), "MMM dd, yyyy hh:mm a"),
      periodLabel: getPeriodLabel(),
      startDate: startDate ? formatSelectedDate(startDate) : "All Time",
      endDate: endDate ? formatSelectedDate(endDate) : "All Time",
      generatedBy: user?.fullName || user?.username || "Staff",
    }),
    [
      endDate,
      formatSelectedDate,
      getPeriodLabel,
      startDate,
      user?.fullName,
      user?.username,
    ],
  );

  const handleGenerateReport = useCallback(
    async (mode: MedicineReportMode, target: MedicineReportTarget) => {
      const preview = openPrintPreview("Medicine inventory report");
      if (!preview) {
        showNotification(PRINT_POPUP_BLOCKED, "error");
        return;
      }
      setIsGeneratingReport(true);
      const targetLabel = MEDICINE_REPORT_TARGET_LABELS[target];
      const loadingId = showNotification(
        `Generating ${targetLabel.toLowerCase()} ${mode} report`,
        "loading",
      );

      try {
        const result = await refetchReport();

        if (result.error || !result.data) {
          throw new Error(
            result.error?.message || "Failed to fetch report data",
          );
        }

        const reportInput = buildReportInput(result.data, target);

        if (mode === "summary") {
          await generateMedicineInventoryReport(reportInput, preview);
        } else {
          await generateDetailedMedicineInventoryReport(reportInput, preview);
        }

        hideNotification(loadingId);
        showNotification(
          `${targetLabel} ${mode === "summary" ? "summary" : "detailed"} report generated successfully`,
          "success",
        );
      } catch (error) {
        preview.fail();
        console.error("Error generating medicine inventory report:", error);
        hideNotification(loadingId);
        showNotification("Failed to generate report", "error");
      } finally {
        setIsGeneratingReport(false);
      }
    },
    [
      buildReportInput,
      hideNotification,
      refetchReport,
      showNotification,
    ],
  );

  const handleExportExcel = useCallback(
    async (target: MedicineReportTarget) => {
      setIsGeneratingReport(true);
      const targetLabel = MEDICINE_REPORT_TARGET_LABELS[target];
      const loadingId = showNotification(
        `Preparing ${targetLabel.toLowerCase()} Excel workbook`,
        "loading",
      );

      try {
        const result = await refetchReport();

        if (result.error || !result.data) {
          throw new Error(
            result.error?.message || "Failed to fetch report data",
          );
        }

        await exportMedicineInventoryToExcel(
          buildReportInput(result.data, target),
        );

        hideNotification(loadingId);
        showNotification(
          `${targetLabel} Excel workbook downloaded successfully`,
          "success",
        );
      } catch (error) {
        console.error("Error exporting medicine inventory Excel workbook:", error);
        hideNotification(loadingId);
        showNotification("Failed to export Excel workbook", "error");
      } finally {
        setIsGeneratingReport(false);
      }
    },
    [buildReportInput, hideNotification, refetchReport, showNotification],
  );

  return (
    <div className="min-h-screen bg-fnh-porcelain pb-4 sm:pb-6 lg:pb-8 w-full overflow-x-hidden">
      <div className="mx-auto w-full max-w-full px-3 sm:px-4 lg:px-6 pt-16 sm:pt-12 lg:pt-2">
        <div className="space-y-4 sm:space-y-5 lg:space-y-6 w-full">
          {/* Page Header */}
          <div className="px-0.5 sm:px-2 lg:px-4">
            <PageHeader
              title="Medicine Inventory"
              eyebrow="Pharmacy"
              icon={Pill}
              subtitle="Track medicine purchases, sales, and stock levels."
              actions={
                <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex sm:flex-wrap sm:items-center">
                  <div className="col-span-2 w-full sm:w-[225px]">
                    <DateRangePicker
                      value={{
                        from: startDate || undefined,
                        to: endDate || undefined,
                      }}
                      onChange={(range) => {
                        setStartDate(range?.from ?? null);
                        setEndDate(range?.to ?? null);
                      }}
                      placeholder="Filter date range"
                      hideSelectedSummary
                      className="text-xs font-semibold text-slate-700"
                      popoverClassName="shadow-xl"
                      disableFutureDates
                      showQuickPresets
                    />
                  </div>

                  <WorkspaceAction icon={TrendingUp} variant="secondary" onClick={() => openModal("addPurchase")}>Add Purchase</WorkspaceAction>
                  <WorkspaceAction icon={ShoppingCart} onClick={() => openModal("addSale")}>Record Sale</WorkspaceAction>

                  <div className="col-span-2 sm:col-span-1">
                    <MedicineReportHeader
                      disabled={isGeneratingReport}
                      isLoading={isGeneratingReport}
                      onGenerateReport={handleGenerateReport}
                      onExportExcel={handleExportExcel}
                    />
                  </div>
                </div>
              }
            />
          </div>

          {/* Low Stock Alert Banner */}
          {lowStockItems.length > 0 && (
            <div className="px-0.5 sm:px-2 lg:px-4">
              <div className="rounded-[1.375rem] border border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-amber-50/40 to-white p-4 shadow-2xs">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100/90 text-amber-800 ring-1 ring-inset ring-amber-200">
                      <AlertTriangle aria-hidden className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-amber-950">
                        Low Stock Alert · {lowStockItems.length} item{lowStockItems.length === 1 ? "" : "s"}
                      </h4>
                      <p className="mt-0.5 text-xs text-amber-800/90">
                        Running at or below threshold and ready for restocking.
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {lowStockItems.slice(0, 5).map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950 shadow-2xs"
                          >
                            <span>{getMedicineDisplayName(item)}</span>
                            <span className="rounded-md bg-amber-100/80 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 tabular-nums">
                              {item.currentStock} left
                            </span>
                          </span>
                        ))}
                        {lowStockItems.length > 5 && (
                          <span className="inline-flex items-center px-2 py-1 text-xs font-semibold text-amber-800">
                            +{lowStockItems.length - 5} more
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("medicines");
                      setFilter("lowStockOnly", true);
                      setFilter("page", 1);
                    }}
                    className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 shadow-2xs transition-colors hover:bg-amber-50"
                  >
                    Filter low stock
                    <ChevronRight aria-hidden className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Inventory Overview — Asymmetric Bento matching Cash Tracking (zero number wrapping) */}
          <section
            aria-labelledby="medicine-inventory-overview"
            aria-busy={isLoading}
            className="@container px-0.5 sm:px-2 lg:px-4 space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2
                id="medicine-inventory-overview"
                className="text-base font-semibold tracking-tight text-slate-950 sm:text-lg"
              >
                Inventory overview
              </h2>
              <p className="text-xs font-medium text-slate-600">
                {getPeriodLabel()} · Live stock valuation &amp; flow
              </p>
            </div>

            <div className="grid min-w-0 gap-3 @[48rem]:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
              {/* Hero Stock Value Card */}
              <dl className={`${iconMotion.trigger} flex min-w-0 flex-col justify-between rounded-[1.375rem] bg-[#113e41] p-4 text-white shadow-xs sm:p-5`}>
                <div>
                  <dt className="flex items-center gap-2 text-sm font-medium text-teal-50">
                    <Package aria-hidden className={`${iconMotion.icon} size-[18px]`} />
                    Total stock value
                  </dt>
                  <dd className="mt-2 text-2xl font-semibold tracking-tight tabular-nums whitespace-nowrap sm:text-3xl xl:text-[2.25rem]">
                    {isLoading ? (
                      <span
                        className="block h-9 w-40 rounded-lg bg-white/15 motion-safe:animate-pulse"
                        aria-label="Loading stock value"
                      />
                    ) : (
                      formatCurrency(stats?.totalStockValue || 0)
                    )}
                  </dd>
                </div>

                <div className="mt-4 grid grid-cols-2 divide-x divide-teal-100/20 border-t border-teal-100/20 pt-3">
                  <div className="min-w-0 pr-3">
                    <dt className="flex items-center gap-1.5 text-xs text-teal-50/85">
                      <ShieldCheck aria-hidden className="size-3.5 shrink-0" />
                      Stock health
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums sm:text-base">
                      {isLoading
                        ? "—"
                        : (stats?.lowStockCount || 0) === 0
                          ? "All healthy"
                          : `${stats?.lowStockCount} low stock`}
                    </dd>
                  </div>
                  <div className="min-w-0 pl-3">
                    <dt className="flex items-center gap-1.5 text-xs text-teal-50/85">
                      <CalendarDays aria-hidden className="size-3.5 shrink-0" />
                      Period
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-semibold sm:text-base">
                      {getPeriodLabel()}
                    </dd>
                  </div>
                </div>
              </dl>

              {/* Structured Right Metric Rows */}
              <dl className="divide-y divide-slate-100 rounded-[1.375rem] border border-slate-200 bg-white px-3.5 shadow-xs sm:px-4">
                <div className={`${iconMotion.trigger} flex items-center gap-3 py-3`}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-800">
                    <ShoppingCart aria-hidden className={`${iconMotion.icon} size-4`} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs font-semibold text-slate-900 sm:text-sm">
                      Total sales
                    </dt>
                    <p className="truncate text-xs text-slate-500">
                      {isLoading ? "Loading…" : `${stats?.totalSalesCount || 0} sale(s) recorded`}
                    </p>
                  </div>
                  <dd className="shrink-0 text-right text-sm font-semibold tabular-nums whitespace-nowrap text-slate-950 sm:text-base">
                    {isLoading ? (
                      <span className="block h-5 w-24 rounded-md bg-slate-100 motion-safe:animate-pulse" />
                    ) : (
                      formatCurrency(stats?.totalSalesAmount || 0)
                    )}
                  </dd>
                </div>

                <div className={`${iconMotion.trigger} flex items-center gap-3 py-3`}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
                    <TrendingUp aria-hidden className={`${iconMotion.icon} size-4`} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs font-semibold text-slate-900 sm:text-sm">
                      Total purchases
                    </dt>
                    <p className="truncate text-xs text-slate-500">
                      {isLoading ? "Loading…" : `${stats?.totalPurchasesCount || 0} purchase(s) logged`}
                    </p>
                  </div>
                  <dd className="shrink-0 text-right text-sm font-semibold tabular-nums whitespace-nowrap text-slate-950 sm:text-base">
                    {isLoading ? (
                      <span className="block h-5 w-24 rounded-md bg-slate-100 motion-safe:animate-pulse" />
                    ) : (
                      formatCurrency(stats?.totalPurchasesAmount || 0)
                    )}
                  </dd>
                </div>

                <div className={`${iconMotion.trigger} flex items-center gap-3 py-3`}>
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-xl",
                      (stats?.lowStockCount || 0) > 0
                        ? "bg-amber-50 text-amber-800"
                        : "bg-clinic-soft text-clinic-ink",
                    )}
                  >
                    <AlertTriangle aria-hidden className={`${iconMotion.icon} size-4`} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs font-semibold text-slate-900 sm:text-sm">
                      Low stock items
                    </dt>
                    <p className="truncate text-xs text-slate-500">
                      {(stats?.lowStockCount || 0) > 0
                        ? "Needs restocking soon"
                        : "All medicines above threshold"}
                    </p>
                  </div>
                  <dd className="shrink-0 text-right">
                    {isLoading ? (
                      <span className="block h-5 w-10 rounded-md bg-slate-100 motion-safe:animate-pulse" />
                    ) : (stats?.lowStockCount || 0) > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("medicines");
                          setFilter("lowStockOnly", true);
                          setFilter("page", 1);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold tabular-nums text-amber-900 transition-colors hover:bg-amber-100"
                      >
                        {stats?.lowStockCount}
                        <ChevronRight aria-hidden className="size-3" />
                      </button>
                    ) : (
                      <span className="text-sm font-semibold tabular-nums text-slate-900 sm:text-base">
                        0
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* Tabs */}
          <div className="px-0.5 sm:px-2 lg:px-4">
            <div className="relative">
              {showLeftIndicator && (
                <div className="absolute left-0 top-0 bottom-0 z-10 w-10 bg-gradient-to-r from-clinic-canvas to-transparent pointer-events-none flex items-center">
                  <ChevronRight className="w-4 h-4 text-slate-400 rotate-180 ml-1" />
                </div>
              )}
              {showRightIndicator && (
                <div className="absolute right-0 top-0 bottom-0 z-10 w-12 bg-gradient-to-l from-clinic-canvas to-transparent pointer-events-none flex items-center justify-end pr-1">
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              )}

              <div
                ref={tabsScrollRef}
                className="overflow-x-auto scrollbar-hide"
                style={{ scrollbarWidth: "none" }}
              >
                <div
                  role="tablist"
                  aria-label="Inventory views"
                  className="inline-flex min-w-max gap-1 rounded-2xl border border-clinic-line bg-white p-1 shadow-2xs"
                >
                  {tabConfig.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "relative flex min-h-10 items-center gap-2 rounded-xl px-3.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap",
                          isActive
                            ? "text-white"
                            : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink",
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="medicine-inventory-tab-pill"
                            transition={SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-xl bg-clinic shadow-xs"
                          />
                        )}
                        <tab.icon aria-hidden className="relative z-10 size-4" />
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Search and Filters */}
          <div className="px-0.5 sm:px-2 lg:px-4">
            <div className="clinic-panel p-3 sm:p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
              {/* Search Input */}
              <div className="flex-1 min-w-[180px] sm:min-w-[220px] relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder={
                    activeTab === "medicines" ||
                    activeTab === "purchases" ||
                    activeTab === "activity"
                      ? "Search medicine name, generic, or company..."
                      : activeTab === "sales"
                        ? "Search patient, medicine, or admission number..."
                        : `Search ${activeTab}...`
                  }
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-10 w-full pl-9 pr-4 bg-slate-50/70 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-500 focus:bg-white focus:border-clinic focus:outline-none focus:ring-2 focus:ring-clinic/15 transition-colors"
                />
              </div>

              {/* Manage Dropdown */}
              <ManageDropdown
                openModal={openModal}
                canManagePackages={Boolean(user?.role && isAdminRole(user.role))}
              />

              {activeTab === "medicines" && (
                <GroupFilterDropdown
                  value={filters.groupId}
                  onChange={(value) => {
                    setFilter("groupId", value);
                    setFilter("page", 1);
                  }}
                />
              )}

              {activeTab === "medicines" && filters.lowStockOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter("lowStockOnly", false);
                    setFilter("page", 1);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  <AlertTriangle aria-hidden className="size-3.5" />
                  Low stock only
                  <X aria-hidden className="size-3.5" />
                </button>
              )}

              {(activeTab === "medicines" || activeTab === "groups") &&
                (filters.search || filters.groupId || filters.lowStockOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      resetFilters();
                      setSearchTerm("");
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-xl px-3 text-xs font-semibold text-clinic-ink hover:bg-clinic-soft transition-colors"
                  >
                    <X aria-hidden className="size-3.5" />
                    Reset filters
                  </button>
                )}
            </div>
          </div>

          {/* Content Area - Data Tables */}
          <div className="px-1 sm:px-2 lg:px-4 pb-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                {activeTab === "activity" && (
                  <ActivityTable
                    search={searchTerm}
                    startDate={startDateIso}
                    endDate={endDateIso}
                  />
                )}
                {activeTab === "purchases" && <PurchaseTable />}
                {activeTab === "sales" && <SaleTable />}
                {activeTab === "medicines" && <MedicineTable />}
                {activeTab === "groups" && (
                  <GroupTable
                    search={searchTerm}
                    startDate={startDateIso}
                    endDate={endDateIso}
                  />
                )}
                {activeTab === "companies" && (
                  <CompanyTable
                    search={searchTerm}
                    startDate={startDateIso}
                    endDate={endDateIso}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Modals */}
      <AddPurchaseModal
        isOpen={activeModal === "addPurchase"}
        onClose={closeModal}
      />
      <AddSaleModal isOpen={activeModal === "addSale"} onClose={closeModal} />
      <ManageMedicinePackagesModal
        isOpen={activeModal === "managePackages"}
        onClose={closeModal}
      />
      <AddMedicineModal
        isOpen={activeModal === "addMedicine"}
        onClose={closeModal}
      />
      <EditMedicineModal
        isOpen={activeModal === "editMedicine"}
        onClose={closeModal}
        medicine={
          (modalData?.medicine as import("./types").Medicine | null) || null
        }
      />
      <AddCompanyModal
        isOpen={activeModal === "addCompany"}
        onClose={closeModal}
        initialName={(modalData?.name as string) || ""}
      />
      <AddGroupModal
        isOpen={activeModal === "addGroup"}
        onClose={closeModal}
        initialName={(modalData?.name as string) || ""}
      />
      <EditGroupModal
        isOpen={activeModal === "editGroup"}
        onClose={closeModal}
        initialGroupId={(modalData?.groupId as number | undefined) ?? null}
        initialGroupName={(modalData?.groupName as string) || ""}
      />
      <EditCompanyModal
        isOpen={activeModal === "editCompany"}
        onClose={closeModal}
        companyId={(modalData?.companyId as number | undefined) ?? null}
        initialName={(modalData?.name as string) || ""}
        initialAddress={(modalData?.address as string) || ""}
        initialPhoneNumber={(modalData?.phoneNumber as string) || ""}
      />
    </div>
  );
};

export default MedicineInventoryPage;
