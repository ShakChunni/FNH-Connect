"use client";

import React, { useCallback } from "react";
import { CircleDollarSign, Percent } from "lucide-react";
import { FilterDrawerShell, FinancialFilterSelect } from "@/components/ui";
import { usePathologyFilterStore } from "../../stores/filterStore";
import {
  DoctorFilter,
  StatusFilter,
  DateRangeFilter,
  TestFilter,
} from "./components";

/**
 * Filters Panel - Slide-out drawer from right
 */
export const Filters: React.FC = () => {
  const isOpen = usePathologyFilterStore((state) => state.panel.isOpen);
  const closeFilterPanel = usePathologyFilterStore(
    (state) => state.closeFilterPanel,
  );
  const clearAllFilters = usePathologyFilterStore(
    (state) => state.clearAllFilters,
  );
  const filters = usePathologyFilterStore((state) => state.filters);
  const hasDue = usePathologyFilterStore((state) => state.filters.hasDue);
  const hasDiscount = usePathologyFilterStore(
    (state) => state.filters.hasDiscount,
  );
  const setHasDue = usePathologyFilterStore((state) => state.setHasDue);
  const setHasDiscount = usePathologyFilterStore(
    (state) => state.setHasDiscount,
  );

  const activeCount = [
    filters.orderedById !== null,
    filters.doneById !== null,
    filters.status !== "All",
    filters.testNames.length > 0,
    filters.dateRange !== "all",
    filters.search !== "",
    filters.hasDue !== null,
    filters.hasDiscount !== null,
  ].filter(Boolean).length;

  const handleClearAll = useCallback(() => {
    clearAllFilters();
  }, [clearAllFilters]);

  return (
    <FilterDrawerShell
      isOpen={isOpen}
      onClose={closeFilterPanel}
      onClearAll={handleClearAll}
      activeCount={activeCount}
      title="Pathology Filters"
      subtitle="Doctor, status, date & lab tests"
      titleId="filter-panel-title"
    >
      <div className="clinic-drawer-card space-y-4">
        <DoctorFilter />
        <StatusFilter />
        <DateRangeFilter />
      </div>

      <div className="clinic-drawer-card space-y-4">
        <FinancialFilterSelect
          label="Due"
          icon={CircleDollarSign}
          value={hasDue}
          onChange={setHasDue}
          activeLabel="Patients with due"
        />

        <FinancialFilterSelect
          label="Discount"
          icon={Percent}
          value={hasDiscount}
          onChange={setHasDiscount}
          activeLabel="Patients with discount"
        />
      </div>

      <div className="clinic-drawer-card">
        <TestFilter />
      </div>
    </FilterDrawerShell>
  );
};

export default Filters;
