"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar, Check, ChevronDown, ChevronLeft } from "lucide-react";
import { format } from "date-fns";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { CalendarWithMonthYearPicker } from "@/components/ui/calendar";
import { useInfertilityFilterStore } from "../../../stores/filterStore";
import { useInfertilityTestFilterStore } from "../../../stores/testFilterStore";

const DATE_OPTIONS = [
  { value: "all", label: "All Time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7days", label: "Last 7 Days" },
  { value: "last30days", label: "Last 30 Days" },
  { value: "thisMonth", label: "This Month" },
  { value: "lastMonth", label: "Last Calendar Month" },
  { value: "custom", label: "Custom Range" },
];

interface DateRangeFilterProps {
  scope?: "patients" | "investigations";
}

export const DateRangeFilter: React.FC<DateRangeFilterProps> = ({
  scope = "investigations",
}) => {
  const patientDateRange = useInfertilityFilterStore(
    (state) => state.dateRange,
  );
  const patientStartDate = useInfertilityFilterStore(
    (state) => state.startDate,
  );
  const patientEndDate = useInfertilityFilterStore((state) => state.endDate);
  const setPatientDateRange = useInfertilityFilterStore(
    (state) => state.setDateRange,
  );
  const setPatientCustomDateRange = useInfertilityFilterStore(
    (state) => state.setCustomDateRange,
  );
  const investigationFilters = useInfertilityTestFilterStore(
    (state) => state.filters,
  );
  const setInvestigationDateRange = useInfertilityTestFilterStore(
    (state) => state.setDateRange,
  );
  const setInvestigationCustomDateRange = useInfertilityTestFilterStore(
    (state) => state.setCustomDateRange,
  );
  const isPatientScope = scope === "patients";
  const filters = isPatientScope
    ? {
        dateRange: patientDateRange,
        startDate: patientStartDate,
        endDate: patientEndDate,
      }
    : investigationFilters;
  const setDateRange = isPatientScope
    ? setPatientDateRange
    : setInvestigationDateRange;
  const setCustomDateRange = isPatientScope
    ? setPatientCustomDateRange
    : setInvestigationCustomDateRange;
  const [isOpen, setIsOpen] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [tempRange, setTempRange] = useState<{ from?: Date; to?: Date }>({
    from: filters.startDate ?? undefined,
    to: filters.endDate ?? undefined,
  });

  useEffect(() => {
    if (filters.dateRange === "custom" && filters.startDate && filters.endDate) {
      setTempRange({
        from: filters.startDate,
        to: filters.endDate,
      });
    }
  }, [filters.dateRange, filters.endDate, filters.startDate]);

  const handleSelect = (option: string) => {
    if (option === "custom") {
      setShowCalendar(true);
      setTempRange({
        from:
          filters.dateRange === "custom"
            ? filters.startDate ?? undefined
            : undefined,
        to:
          filters.dateRange === "custom"
            ? filters.endDate ?? undefined
            : undefined,
      });
      setIsOpen(false);
      return;
    }

    setDateRange(option);
    setShowCalendar(false);
    setIsOpen(false);
  };

  const handleDateClick = (date: Date) => {
    const selectedDate = new Date(date);
    selectedDate.setHours(0, 0, 0, 0);

    if (!tempRange.from || tempRange.to) {
      setTempRange({ from: selectedDate, to: undefined });
      return;
    }

    const from =
      selectedDate < tempRange.from ? selectedDate : tempRange.from;
    const to =
      selectedDate < tempRange.from ? tempRange.from : selectedDate;

    setTempRange({ from, to });
    setCustomDateRange(from, to);
    setShowCalendar(false);
  };

  const displayText =
    filters.dateRange === "custom" && filters.startDate && filters.endDate
      ? `${format(filters.startDate, "MMM dd")} – ${format(
          filters.endDate,
          "MMM dd, yyyy",
        )}`
      : DATE_OPTIONS.find((option) => option.value === filters.dateRange)
          ?.label ?? "Select Range";

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <Calendar className="h-3.5 w-3.5" />
        Report period
      </label>

      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (showCalendar) setShowCalendar(false);
          else setIsOpen((current) => !current);
        }}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 transition hover:border-clinic hover:bg-slate-50 focus:border-clinic focus:outline-none focus:ring-2 focus:ring-clinic/10"
      >
        <span
          className={
            filters.dateRange === "all"
              ? "text-slate-500"
              : "font-semibold text-clinic-ink"
          }
        >
          {displayText}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-slate-400 transition-transform ${
            isOpen || showCalendar ? "rotate-180" : ""
          }`}
        />
      </button>

      <DropdownPortal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        buttonRef={buttonRef}
        className="min-w-[230px]"
      >
        <div role="listbox" className="max-h-[280px] overflow-y-auto p-1">
          {DATE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={filters.dateRange === option.value}
              onClick={() => handleSelect(option.value)}
              className={`mt-0.5 first:mt-0 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${
                filters.dateRange === option.value
                  ? "bg-clinic font-semibold text-white"
                  : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
              }`}
            >
              <span>{option.label}</span>
              {filters.dateRange === option.value && (
                <Check className="h-4 w-4 shrink-0" />
              )}
            </button>
          ))}
        </div>
      </DropdownPortal>

      {showCalendar && (
        <div className="animate-in space-y-3 fade-in slide-in-from-top-2 duration-200">
          <button
            type="button"
            onClick={() => {
              setShowCalendar(false);
              setTempRange({ from: undefined, to: undefined });
            }}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-clinic-ink"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Back to presets
          </button>

          <div className="rounded-xl border border-clinic-line bg-clinic-soft/60 p-3">
            <p className="text-2xs font-black uppercase tracking-widest text-clinic-ink">
              {tempRange.from ? "Select end date" : "Select start date"}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="block text-2xs font-bold uppercase text-slate-500">
                  From
                </span>
                <span className="font-bold text-slate-800">
                  {tempRange.from
                    ? format(tempRange.from, "MMM dd, yyyy")
                    : "—"}
                </span>
              </div>
              <div>
                <span className="block text-2xs font-bold uppercase text-slate-500">
                  To
                </span>
                <span className="font-bold text-slate-800">
                  {tempRange.to
                    ? format(tempRange.to, "MMM dd, yyyy")
                    : "—"}
                </span>
              </div>
            </div>
          </div>

          <CalendarWithMonthYearPicker
            value={tempRange.from}
            onSelect={handleDateClick}
            selectedRange={tempRange}
            disableFutureDates={false}
          />
        </div>
      )}
    </div>
  );
};

export default DateRangeFilter;
