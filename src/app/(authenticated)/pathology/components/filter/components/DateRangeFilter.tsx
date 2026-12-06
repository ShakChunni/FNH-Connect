"use client";

import React, { useRef, useState, useEffect } from "react";
import { Calendar, ChevronDown, Check, ChevronLeft } from "lucide-react";
import { format } from "date-fns";
import { usePathologyFilterStore } from "../../../stores/filterStore";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { CalendarWithMonthYearPicker } from "@/components/ui/calendar";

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

export const DateRangeFilter: React.FC = () => {
  const filters = usePathologyFilterStore((state) => state.filters);
  const setDateRange = usePathologyFilterStore((state) => state.setDateRange);
  const setCustomDateRange = usePathologyFilterStore(
    (state) => state.setCustomDateRange
  );

  const [isOpen, setIsOpen] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // State for custom date range selection
  const [tempRange, setTempRange] = useState<{ from?: Date; to?: Date }>({
    from: filters.startDate || undefined,
    to: filters.endDate || undefined,
  });

  // Sync tempRange with filters when custom dates change externally
  useEffect(() => {
    if (
      filters.dateRange === "custom" &&
      filters.startDate &&
      filters.endDate
    ) {
      setTempRange({
        from: filters.startDate,
        to: filters.endDate,
      });
    }
  }, [filters.startDate, filters.endDate, filters.dateRange]);

  const handleSelect = (option: string) => {
    if (option === "custom") {
      // Show calendar picker inline
      setShowCalendar(true);
      setTempRange({ from: undefined, to: undefined });
      setIsOpen(false);
    } else {
      setDateRange(option);
      setShowCalendar(false);
      setIsOpen(false);
    }
  };

  const handleDateClick = (date: Date) => {
    const normalizedDate = new Date(date);
    normalizedDate.setHours(0, 0, 0, 0);

    // If no start date, set it
    if (!tempRange.from) {
      setTempRange({ from: normalizedDate, to: undefined });
      return;
    }

    // If start date exists but no end date
    if (!tempRange.to) {
      let startDate = tempRange.from;
      let endDate = normalizedDate;

      // Swap if clicked date is before start
      if (normalizedDate < tempRange.from) {
        startDate = normalizedDate;
        endDate = tempRange.from;
      }

      // Set end date to end of day
      const endOfDay = new Date(endDate);
      endOfDay.setHours(23, 59, 59, 999);

      // Update temp range and apply filter
      setTempRange({ from: startDate, to: endDate });
      setCustomDateRange(startDate, endOfDay);

      // Close calendar after selection
      setTimeout(() => setShowCalendar(false), 300);
      return;
    }

    // If both dates exist, reset and start new range
    setTempRange({ from: normalizedDate, to: undefined });
  };

  const handleClear = () => {
    setTempRange({ from: undefined, to: undefined });
  };

  const handleBackToPresets = () => {
    setShowCalendar(false);
    setTempRange({ from: undefined, to: undefined });
  };

  const selectedLabel =
    DATE_OPTIONS.find((opt) => opt.value === filters.dateRange)?.label ||
    "Select Range";

  // Display text for button - show actual dates if custom range is set
  const displayText =
    filters.dateRange === "custom" && filters.startDate && filters.endDate
      ? `${format(filters.startDate, "MMM dd")} - ${format(
          filters.endDate,
          "MMM dd, yyyy"
        )}`
      : selectedLabel;

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <Calendar aria-hidden className="w-3.5 h-3.5 text-clinic" />
        Date Range
      </label>

      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (showCalendar) {
            setShowCalendar(false);
          } else {
            setIsOpen(!isOpen);
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`w-full min-h-11 flex items-center justify-between gap-2 px-3.5 py-2.5
          bg-white border rounded-xl shadow-2xs
          text-sm text-slate-700
          hover:border-clinic-line hover:bg-clinic-soft/40
          focus:outline-none focus:ring-2 focus:ring-clinic/15 focus:border-clinic
          transition-colors ${
            isOpen || showCalendar
              ? "border-clinic ring-2 ring-clinic/15"
              : filters.dateRange !== "all"
                ? "border-clinic-line bg-clinic-soft/30"
                : "border-slate-200"
          }`}
      >
        <span
          className={
            filters.dateRange === "all"
              ? "text-slate-500"
              : "text-clinic-ink font-semibold"
          }
        >
          {displayText}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
            isOpen || showCalendar ? "rotate-180 text-clinic" : ""
          }`}
        />
      </button>

      {/* Preset Options Dropdown */}
      <DropdownPortal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        buttonRef={buttonRef}
        className="min-w-[220px]"
      >
        <div role="listbox" className="p-1 max-h-[280px] overflow-y-auto">
          {DATE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={filters.dateRange === option.value}
              onClick={() => handleSelect(option.value)}
              className={`mt-0.5 first:mt-0 w-full text-left px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
                filters.dateRange === option.value
                  ? "bg-clinic text-white font-semibold"
                  : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
              }`}
            >
              <div className="flex items-center justify-between">
                <span>{option.label}</span>
                {filters.dateRange === option.value && (
                  <Check className="w-4 h-4 shrink-0" />
                )}
              </div>
            </button>
          ))}
        </div>
      </DropdownPortal>

      {/* Inline Calendar - Shows when custom range is selected */}
      {showCalendar && (
        <div className="mt-3 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Back button */}
          <button
            onClick={handleBackToPresets}
            className="h-9 flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-fnh-navy transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3 h-3" />
            Back to presets
          </button>

          {/* Selected Range Display */}
          <div className="bg-slate-50 rounded-xl p-3 space-y-2 border border-slate-200">
            <div className="text-2xs font-black text-slate-500 uppercase tracking-widest">
              {tempRange.from && tempRange.to
                ? "Selected Range"
                : "Select Start & End Date"}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex flex-col gap-1">
                <span className="text-slate-500 font-bold text-2xs uppercase tracking-wider">
                  From
                </span>
                <span className="font-bold text-fnh-navy">
                  {tempRange.from
                    ? format(tempRange.from, "MMM dd, yyyy")
                    : "—"}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-slate-500 font-bold text-2xs uppercase tracking-wider">
                  To
                </span>
                <span className="font-bold text-fnh-navy">
                  {tempRange.to ? format(tempRange.to, "MMM dd, yyyy") : "—"}
                </span>
              </div>
            </div>
            {(tempRange.from || tempRange.to) && (
              <button
                type="button"
                onClick={handleClear}
                className="w-full mt-2 h-9 px-3 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 rounded-lg transition-colors cursor-pointer border border-slate-300"
              >
                Clear Selection
              </button>
            )}
          </div>

          {/* Calendar - Inline, not in portal */}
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
