"use client";

import React from "react";
import { FilterDrawerShell } from "@/components/ui";
import { useInfertilityTestFilterStore } from "../../stores/testFilterStore";
import {
  DoctorFilter,
  StatusFilter,
  DateRangeFilter,
  TestFilter,
} from "./components";

/**
 * Filters Panel for Investigations - Slide-out drawer from right
 */
export const Filters: React.FC = () => {
  const isOpen = useInfertilityTestFilterStore((state) => state.panel.isOpen);
  const closeFilterPanel = useInfertilityTestFilterStore(
    (state) => state.closeFilterPanel,
  );
  const clearAllFilters = useInfertilityTestFilterStore(
    (state) => state.clearAllFilters,
  );
  const getActiveFilterCount = useInfertilityTestFilterStore(
    (state) => state.getActiveFilterCount,
  );

  const activeCount = getActiveFilterCount();

  return (
    <FilterDrawerShell
      isOpen={isOpen}
      onClose={closeFilterPanel}
      onClearAll={clearAllFilters}
      activeCount={activeCount}
      title="Investigation Filters"
      subtitle="Doctor, status, period & tests"
      titleId="investigation-filter-panel-title"
    >
      <div className="clinic-drawer-card space-y-4">
        <DoctorFilter />
        <StatusFilter />
      </div>

      <div className="clinic-drawer-card">
        <DateRangeFilter />
      </div>

      <div className="clinic-drawer-card">
        <TestFilter />
      </div>
    </FilterDrawerShell>
  );
};

export default Filters;
