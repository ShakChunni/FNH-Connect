"use client";

import React, { useRef } from "react";
import { Building2, Calendar, ChevronDown, X } from "lucide-react";
import { format } from "date-fns";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { CalendarWithMonthYearPicker } from "@/components/ui/calendar";
import { StaffFilter } from "@/components/ui/StaffFilter";
import type {
  DatePreset,
  Department,
  DepartmentFilter,
  CustomDateRange,
  CashTrackerStaffOption,
} from "./types";

interface DateRangeState {
  from?: Date;
  to?: Date;
}

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "lastWeek", label: "Last 7 Days" },
  { value: "thisMonth", label: "This Month" },
  { value: "lastCalendarMonth", label: "Last Month" },
  { value: "last30Days", label: "Last 30 Days" },
  { value: "custom", label: "Custom Range" },
];

interface CashTrackerFiltersProps {
  datePreset: DatePreset;
  departmentId: DepartmentFilter;
  staffId: number | null;
  departments: Department[];
  staffOptions: CashTrackerStaffOption[];
  canSelectStaff: boolean;
  showDepartments?: boolean;
  isDeptDropdownOpen: boolean;
  isDateDropdownOpen: boolean;
  isCustomRangePickerOpen: boolean;
  customDateRange: CustomDateRange | null;
  isFetching: boolean;
  onStaffSelect: (staffId: number | null) => void;
  onDepartmentSelect: (deptId: DepartmentFilter) => void;
  onDatePresetSelect: (preset: DatePreset) => void;
  onCustomDateRangeSelect: (range: CustomDateRange | null) => void;
  onDeptDropdownToggle: () => void;
  onDateDropdownToggle: () => void;
  onCustomRangePickerToggle: () => void;
  onDeptDropdownClose: () => void;
  onDateDropdownClose: () => void;
  onCustomRangePickerClose: () => void;
}

/**
 * Filter dropdowns for department and date range
 */
export const CashTrackerFilters: React.FC<CashTrackerFiltersProps> = ({
  datePreset,
  departmentId,
  staffId,
  departments,
  staffOptions,
  canSelectStaff,
  showDepartments = true,
  isDeptDropdownOpen,
  isDateDropdownOpen,
  isCustomRangePickerOpen,
  customDateRange,
  isFetching,
  onStaffSelect,
  onDepartmentSelect,
  onDatePresetSelect,
  onCustomDateRangeSelect,
  onDeptDropdownToggle,
  onDateDropdownToggle,
  onCustomRangePickerToggle,
  onDeptDropdownClose,
  onDateDropdownClose,
  onCustomRangePickerClose,
}) => {
  const deptButtonRef = useRef<HTMLButtonElement>(null);
  const dateButtonRef = useRef<HTMLButtonElement>(null);

  // Custom range picker state
  const [tempRange, setTempRange] = React.useState<DateRangeState>({
    from: customDateRange?.from,
    to: customDateRange?.to,
  });

  // Reset temp range when custom range picker opens
  React.useEffect(() => {
    if (isCustomRangePickerOpen) {
      setTempRange({
        from: customDateRange?.from,
        to: customDateRange?.to,
      });
    }
  }, [isCustomRangePickerOpen, customDateRange]);

  // Get labels
  const selectedDeptLabel =
    departmentId === "all"
      ? "All General Depts"
      : departmentId === "admission"
        ? "All Admissions"
        : departments.find((d) => d.id === departmentId)?.name || "All";

  const orderedDepartments = React.useMemo(() => {
    return [...departments].sort((a, b) => {
      const aIsPathology = a.name.trim().toLowerCase() === "pathology";
      const bIsPathology = b.name.trim().toLowerCase() === "pathology";

      if (aIsPathology) return -1;
      if (bIsPathology) return 1;
      return 0;
    });
  }, [departments]);

  // Get date label - show custom range dates if custom is selected
  const getSelectedDateLabel = () => {
    if (
      datePreset === "custom" &&
      customDateRange?.from &&
      customDateRange?.to
    ) {
      return `${format(customDateRange.from, "MMM dd")} - ${format(customDateRange.to, "MMM dd")}`;
    }
    return DATE_PRESETS.find((p) => p.value === datePreset)?.label || "Today";
  };

  const handleDateClick = (date: Date) => {
    const normalizedDate = new Date(date);
    normalizedDate.setHours(0, 0, 0, 0);

    // If no start date, set it
    if (!tempRange.from) {
      setTempRange({ from: normalizedDate, to: undefined });
      return;
    }

    // If start date exists but no end date, set end date
    if (!tempRange.to) {
      if (normalizedDate < tempRange.from) {
        // If clicked date is before start, swap them
        setTempRange({ from: normalizedDate, to: tempRange.from });
      } else if (normalizedDate > tempRange.from) {
        // Only set end date if it's after start date
        setTempRange({ from: tempRange.from, to: normalizedDate });
      }
      // If same date, allow single day selection
      else {
        setTempRange({ from: normalizedDate, to: normalizedDate });
      }
      return;
    }

    // If both dates exist, reset and start new range
    setTempRange({ from: normalizedDate, to: undefined });
  };

  const handleConfirmRange = () => {
    if (tempRange.from && tempRange.to) {
      onCustomDateRangeSelect({ from: tempRange.from, to: tempRange.to });
    }
  };

  const handleClearRange = () => {
    setTempRange({ from: undefined, to: undefined });
    onCustomDateRangeSelect(null);
  };

  const handlePresetClick = (preset: DatePreset) => {
    if (preset === "custom") {
      onDateDropdownClose();
      onCustomRangePickerToggle();
    } else {
      onDatePresetSelect(preset);
    }
  };

  return (
    <div className={canSelectStaff ? "mb-3 grid gap-2 sm:grid-cols-2" : undefined}>
      {canSelectStaff ? (
        <div className="min-w-0">
          <StaffFilter
            staff={staffOptions}
            currentStaffId={staffId}
            onStaffChange={onStaffSelect}
            disabled={isFetching}
            placeholder="All receptionists"
            className="w-full"
            dropdownClassName="w-full"
          />
        </div>
      ) : null}

      <div className={`flex min-w-0 gap-2 ${canSelectStaff ? "items-stretch [&>button]:h-auto [&>button]:min-h-9" : "mb-3 shrink-0"}`}>
        {/* Department Dropdown */}
        {showDepartments && <button
          ref={deptButtonRef}
          type="button"
          onClick={onDeptDropdownToggle}
          disabled={isFetching}
          className="flex-1 flex items-center justify-between gap-1 h-9 px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-fnh-navy-dark transition-colors cursor-pointer disabled:opacity-50"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{selectedDeptLabel}</span>
          </div>
          <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
        </button>}

        {/* Date Dropdown */}
        <button
          ref={dateButtonRef}
          type="button"
          aria-expanded={isDateDropdownOpen}
          aria-label={`Date range: ${getSelectedDateLabel()}`}
          onClick={onDateDropdownToggle}
          disabled={isFetching}
          className="flex-1 flex items-center justify-between gap-1 h-9 px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-fnh-navy-dark transition-colors cursor-pointer disabled:opacity-50"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{getSelectedDateLabel()}</span>
          </div>
          <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* Department Dropdown Portal */}
      <DropdownPortal
        isOpen={showDepartments && isDeptDropdownOpen}
        onClose={onDeptDropdownClose}
        buttonRef={deptButtonRef}
        className="w-48"
      >
        <div className="py-1 max-h-64 overflow-y-auto">
          <button
            onClick={() => onDepartmentSelect("all")}
            className={`flex h-9 w-full items-center px-3 text-left text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer ${
              departmentId === "all"
                ? "text-fnh-navy bg-fnh-navy/5"
                : "text-slate-700"
            }`}
          >
            All General Departments
          </button>
          <button
            onClick={() => onDepartmentSelect("admission")}
            className={`flex h-9 w-full items-center px-3 text-left text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer ${
              departmentId === "admission"
                ? "text-fnh-navy bg-fnh-navy/5"
                : "text-slate-700"
            }`}
          >
            All Admission Departments
          </button>
          {orderedDepartments.map((dept) => (
            <button
              key={dept.id}
              onClick={() => onDepartmentSelect(dept.id)}
              className={`flex h-9 w-full items-center px-3 text-left text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer ${
                departmentId === dept.id
                  ? "text-fnh-navy bg-fnh-navy/5"
                  : "text-slate-700"
              }`}
            >
              {dept.name}
            </button>
          ))}
        </div>
      </DropdownPortal>

      {/* Date Preset Dropdown Portal */}
      <DropdownPortal
        isOpen={isDateDropdownOpen}
        onClose={onDateDropdownClose}
        buttonRef={dateButtonRef}
        className="w-40"
      >
        <div className="py-1">
          {DATE_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              data-date-preset={preset.value}
              onClick={() => handlePresetClick(preset.value)}
              className={`flex h-9 w-full items-center px-3 text-left text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer ${
                datePreset === preset.value
                  ? "text-fnh-navy bg-fnh-navy/5"
                  : "text-slate-700"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </DropdownPortal>

      {/* Custom Range Picker Modal */}
      {isCustomRangePickerOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-slate-950/50"
            onClick={onCustomRangePickerClose}
          />

          {/* Modal Content */}
          <div className="relative z-10 bg-white rounded-xl shadow-xl max-w-sm w-[95vw] max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-fnh-navy">
                Select Custom Date Range
              </h3>
              <button
                type="button"
                onClick={onCustomRangePickerClose}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Calendar */}
            <div className="p-4">
              <CalendarWithMonthYearPicker
                value={tempRange.from}
                onSelect={handleDateClick}
                disabled={false}
                disableFutureDates={true}
                selectedRange={tempRange}
                className="border-0 shadow-none"
              />

              {/* Selected Range Display */}
              {(tempRange.from || tempRange.to) && (
                <div className="space-y-3 border-t border-slate-100 pt-4 mt-4">
                  <div className="text-2xs font-black text-slate-500 uppercase tracking-widest">
                    Selected Range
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
                        {tempRange.to
                          ? format(tempRange.to, "MMM dd, yyyy")
                          : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleClearRange}
                      className="flex-1 h-9 px-3 text-xs font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmRange}
                      disabled={!tempRange.from || !tempRange.to}
                      className="flex-1 h-9 px-3 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Confirm
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CashTrackerFilters;
