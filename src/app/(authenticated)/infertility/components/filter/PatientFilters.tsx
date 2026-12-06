"use client";

import React from "react";
import { FilterDrawerShell } from "@/components/ui";
import { useInfertilityFilterStore } from "../../stores/filterStore";
import { DateRangeFilter, TestFilter } from "./components";

export const PatientFilters: React.FC = () => {
  const isOpen = useInfertilityFilterStore((state) => state.panel.isOpen);
  const closeFilterPanel = useInfertilityFilterStore(
    (state) => state.closeFilterPanel,
  );
  const clearAllFilters = useInfertilityFilterStore(
    (state) => state.clearAllFilters,
  );
  const search = useInfertilityFilterStore((state) => state.search);
  const dateRange = useInfertilityFilterStore((state) => state.dateRange);
  const testNames = useInfertilityFilterStore((state) => state.testNames);
  const leadsFilter = useInfertilityFilterStore(
    (state) => state.filters.leadsFilter,
  );
  const activeCount = [
    search.length >= 2,
    dateRange !== "all",
    leadsFilter !== "All",
    testNames.length > 0,
  ].filter(Boolean).length;

  return (
    <FilterDrawerShell
      isOpen={isOpen}
      onClose={closeFilterPanel}
      onClearAll={clearAllFilters}
      activeCount={activeCount}
      title="Patient Filters"
      subtitle="Report period & investigations"
      titleId="patient-filter-panel-title"
    >
      <div className="clinic-drawer-card">
        <DateRangeFilter scope="patients" />
      </div>
      <div className="clinic-drawer-card">
        <TestFilter scope="patients" />
      </div>
    </FilterDrawerShell>
  );
};

export default PatientFilters;
