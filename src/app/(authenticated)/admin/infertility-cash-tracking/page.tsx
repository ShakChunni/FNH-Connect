"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { StaffFilter } from "@/components/ui/StaffFilter";
import { ShiftStatusFilter } from "@/components/ui/ShiftStatusFilter";
import { ClinicSelect } from "@/components/ui/ClinicSelect";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { CASH_PAGE_SIZES } from "@/lib/cashTrackingPage";
import {
  formatBDT,
  formatCalendarDateISO,
  getBDTPresetCalendarRange,
} from "@/lib/timezone";
import { useInfertilityShifts } from "./hooks";
import {
  useInfertilityCashTrackingStore,
  type InfertilityCashTrackingFilters,
} from "./store";
import {
  CashLedgerHeader,
  CashLedgerOverview,
} from "./components/CashLedgerOverview";
import ShiftTable from "./components/ShiftTable";
import ShiftDetailModal from "./components/ShiftDetailModal";

const periods = [
  { id: "all", label: "All dates" },
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last7days", label: "Last 7 days" },
  { id: "thisMonth", label: "This month" },
  { id: "lastMonth", label: "Last month" },
] as const;

const focusStyle =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clinic";
const pagerButton = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors hover:border-clinic-line hover:bg-clinic-soft hover:text-clinic-ink disabled:cursor-not-allowed disabled:opacity-50 ${focusStyle}`;
const PAGE_SIZE_OPTIONS = CASH_PAGE_SIZES.map((size) => ({
  value: size,
  label: `${size} rows`,
}));

const dateKey = (date?: Date | null) =>
  date ? formatCalendarDateISO(date) : "";
const calendarDate = (key: string) =>
  key ? new Date(`${key}T00:00:00`) : undefined;

function rangeLabel({ startDate, endDate }: InfertilityCashTrackingFilters) {
  const format = (key: string) => formatBDT(`${key}T00:00:00+06:00`, "d MMM yyyy");
  if (startDate && endDate) {
    return startDate === endDate
      ? format(startDate)
      : `${format(startDate)} – ${format(endDate)}`;
  }
  if (startDate) return `From ${format(startDate)}`;
  if (endDate) return `Through ${format(endDate)}`;
  return "All dates";
}

export default function InfertilityCashTrackingPage() {
  const {
    filters,
    setFilters,
    resetFilters,
    page,
    pageSize,
    setPage,
    setPageSize,
    selectedShiftId,
    setSelectedShiftId,
  } = useInfertilityCashTrackingStore();
  const [search, setSearch] = useState(filters.search);
  const debounced = useDebounce(search.trim(), 350);

  useEffect(() => {
    if (debounced === search.trim() && debounced !== filters.search) {
      setFilters({ search: debounced });
    }
  }, [debounced, search, filters.search, setFilters]);

  const { data, isLoading, isError, refetch, isFetching, isPlaceholderData } =
    useInfertilityShifts(filters, page, pageSize);
  const pagination = data?.pagination;
  const isInitialLoading = isLoading && !data;
  const isUpdating = isPlaceholderData && isFetching;
  const currentPage = pagination?.page ?? page;
  const period = rangeLabel(filters);
  const hasFilters = !!(
    search ||
    filters.staffId ||
    filters.startDate ||
    filters.endDate ||
    filters.status !== "All" ||
    filters.includeSystemAdmin
  );
  const datePresets = periods.map(({ id, label }) => {
    const { start, end } = getBDTPresetCalendarRange(id);
    return { id, label, startDate: dateKey(start), endDate: dateKey(end) };
  });

  const pages = (position: "top" | "bottom") =>
    pagination && pagination.totalPages > 1 ? (
      <nav
        aria-label={
          position === "top"
            ? "HSI shift pages"
            : "HSI shift pages at end of list"
        }
        className="flex flex-wrap items-center justify-end gap-2"
      >
        <button
          type="button"
          className={pagerButton}
          disabled={currentPage <= 1 || isInitialLoading || isUpdating}
          onClick={() => setPage(currentPage - 1)}
        >
          <ChevronLeft aria-hidden size={15} /> Previous
        </button>
        <p className="px-1 text-xs font-medium tabular-nums text-slate-700">
          Page {currentPage} of {pagination.totalPages}
        </p>
        <button
          type="button"
          className={pagerButton}
          disabled={
            currentPage >= pagination.totalPages ||
            isInitialLoading ||
            isUpdating
          }
          onClick={() => setPage(currentPage + 1)}
        >
          Next <ChevronRight aria-hidden size={15} />
        </button>
      </nav>
    ) : null;

  return (
    <div className="min-h-screen min-w-0 bg-fnh-porcelain pt-16 pb-8 sm:pt-12 lg:pt-3">
      <div className="@container mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-3 sm:gap-5 sm:px-5 xl:px-7">
        <CashLedgerHeader
          refreshing={isFetching}
          onRefresh={() => void refetch()}
        />
        <CashLedgerOverview
          summary={data?.summary}
          period={period}
          loading={isInitialLoading}
          updating={isUpdating}
        />

        <section
          aria-labelledby="hsi-cash-ledger-filters"
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4"
        >
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2
                id="hsi-cash-ledger-filters"
                className="flex items-center gap-2 text-sm font-semibold text-slate-900"
              >
                <SlidersHorizontal
                  aria-hidden
                  size={15}
                  className="text-clinic-ink"
                />{" "}
                Filter shifts
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Dates use shift start time in Bangladesh. Totals cover whole
                shifts.
              </p>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  resetFilters();
                }}
                className={`inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-semibold text-clinic-ink hover:bg-clinic-soft ${focusStyle}`}
              >
                <X aria-hidden size={13} /> Reset filters
              </button>
            )}
          </div>

          <div className="grid min-w-0 grid-cols-2 items-center gap-2 @[55rem]:grid-cols-[minmax(0,1.35fr)_minmax(0,.9fr)_minmax(0,.68fr)_minmax(0,1.15fr)]">
            <label className="relative col-span-2 block min-w-0 @[55rem]:col-span-1">
              <span className="sr-only">Search by staff name</span>
              <Search
                aria-hidden
                className="pointer-events-none absolute top-3 left-3 size-4 text-slate-500"
              />
              <input
                type="search"
                value={search}
                maxLength={150}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search staff name…"
                className={`h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-500 ${focusStyle}`}
              />
            </label>
            <StaffFilter
              staff={data?.filterOptions.staff ?? []}
              currentStaffId={filters.staffId}
              onStaffChange={(staffId) => setFilters({ staffId })}
              placeholder="All staff"
              disabled={!data}
              className="min-w-0"
            />
            <ShiftStatusFilter
              currentStatus={filters.status}
              onStatusChange={(status) => setFilters({ status })}
            />
            <div className="col-span-2 min-w-0 @[55rem]:col-span-1">
              <DateRangePicker
                value={{
                  from: calendarDate(filters.startDate),
                  to: calendarDate(filters.endDate),
                }}
                onChange={(range) =>
                  setFilters({
                    startDate: dateKey(range?.from),
                    endDate: dateKey(range?.to),
                  })
                }
                placeholder="Choose dates"
                showQuickPresets={false}
              />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 pt-3">
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Shift date presets"
            >
              {datePresets.map(({ id, label, startDate, endDate }) => {
                const active =
                  filters.startDate === startDate &&
                  filters.endDate === endDate;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilters({ startDate, endDate })}
                    className={`min-h-9 cursor-pointer rounded-xl px-2.5 text-xs font-semibold transition-colors ${focusStyle} ${
                      active
                        ? "bg-clinic text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={filters.includeSystemAdmin}
                onChange={(event) =>
                  setFilters({
                    includeSystemAdmin: event.target.checked,
                    staffId: null,
                  })
                }
                className={`size-4 rounded accent-clinic ${focusStyle}`}
              />
              Include system admin shifts
            </label>
          </div>
        </section>

        <section
          aria-labelledby="hsi-cash-ledger-shifts"
          aria-busy={isInitialLoading || isUpdating}
          className="flex min-w-0 flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="hsi-cash-ledger-shifts"
                className="text-base font-semibold tracking-tight text-slate-950 sm:text-lg"
              >
                Shift records
              </h2>
              <p className="text-xs text-slate-600" aria-live="polite">
                {isUpdating
                  ? "Updating shifts…"
                  : pagination?.total
                    ? `Showing ${((currentPage - 1) * pageSize + 1).toLocaleString("en-BD")}–${Math.min(currentPage * pageSize, pagination.total).toLocaleString("en-BD")} of ${pagination.total.toLocaleString("en-BD")} shifts`
                    : "Open a shift to review its cash movements."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <span id="hsi-cash-rows-per-page-label">Rows per page</span>
                <ClinicSelect
                  value={pageSize}
                  options={PAGE_SIZE_OPTIONS}
                  onChange={setPageSize}
                  ariaLabel="Rows per page"
                  size="sm"
                  className="min-w-[6.25rem]"
                  dropdownClassName="min-w-[7.5rem]"
                  matchButtonWidth={true}
                />
              </div>
              {pages("top")}
            </div>
          </div>
          {isError && data && (
            <p
              role="alert"
              className="rounded-xl bg-amber-50 p-3 text-xs text-amber-950"
            >
              Couldn’t refresh. Showing the last loaded figures for this page.
            </p>
          )}
          <div
            className={`transition-opacity duration-150 ${
              isUpdating ? "opacity-65" : "opacity-100"
            }`}
          >
            <ShiftTable
              shifts={data?.shifts ?? []}
              isLoading={isInitialLoading}
              isError={isError && !data}
              onRetry={() => void refetch()}
              onSelectShift={(shift) => setSelectedShiftId(shift.id)}
            />
          </div>
          {pages("bottom")}
        </section>
      </div>
      <ShiftDetailModal
        shiftId={selectedShiftId ?? 0}
        isOpen={selectedShiftId !== null}
        onClose={() => setSelectedShiftId(null)}
      />
    </div>
  );
}
