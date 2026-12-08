"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { usePathologyFilterStore } from "../../../stores/filterStore";

interface FilterTriggerButtonProps {
  disabled?: boolean;
}

/**
 * Filter Trigger Button
 * Opens the filter panel, shows active filter count badge
 */
export const FilterTriggerButton: React.FC<FilterTriggerButtonProps> = ({
  disabled = false,
}) => {
  const openFilterPanel = usePathologyFilterStore(
    (state) => state.openFilterPanel
  );

  // Subscribe to actual filter values to ensure reactivity
  const filters = usePathologyFilterStore((state) => state.filters);

  // Calculate active count from filters
  const activeCount = React.useMemo(() => {
    let count = 0;
    if (filters.orderedById !== null) count++;
    if (filters.doneById !== null) count++;
    if (filters.status !== "All") count++;
    if (filters.dateRange !== "all") count++;
    if (filters.testNames.length > 0) count++;
    if (filters.search !== "") count++;
    if (filters.hasDue !== null) count++;
    if (filters.hasDiscount !== null) count++;
    return count;
  }, [filters]);

  return (
    <button
      type="button"
      onClick={openFilterPanel}
      disabled={disabled}
      className={`relative flex items-center justify-center gap-2 h-full w-full sm:w-auto px-4 sm:px-5
        border rounded-full text-sm font-semibold
        transition-colors duration-150
        disabled:opacity-50 disabled:cursor-not-allowed
        shadow-2xs ${
          activeCount > 0
            ? "border-clinic bg-clinic-soft text-clinic-ink"
            : "bg-white border-slate-200 text-slate-700 hover:border-clinic-line hover:bg-clinic-soft/60 hover:text-clinic-ink"
        }`}
      aria-label="Open filters"
    >
      <SlidersHorizontal className="w-4 h-4" />
      <span>Filters</span>

      {/* Active filter count badge */}
      {activeCount > 0 && (
        <span
          className="absolute -top-1.5 -right-1.5 flex items-center justify-center
            min-w-[20px] h-5 px-1.5
            bg-clinic text-white text-xs font-semibold tabular-nums
            rounded-full shadow-xs animate-in fade-in zoom-in-95 duration-150"
        >
          {activeCount}
        </span>
      )}
    </button>
  );
};

export default FilterTriggerButton;
