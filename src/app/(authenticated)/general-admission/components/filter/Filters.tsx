"use client";

import React, { useCallback } from "react";
import { BadgeCheck, CircleDollarSign, Percent } from "lucide-react";
import { FilterDrawerShell, FinancialFilterSelect } from "@/components/ui";
import { useFilterStore } from "../../stores/filterStore";
import {
  DepartmentFilter,
  DoctorFilter,
  StatusFilter,
  DateRangeFilter,
} from "./components";

/**
 * Filters Panel - Slide-out drawer from right
 */
export const Filters: React.FC = () => {
  const isOpen = useFilterStore((state) => state.panel.isOpen);
  const closeFilterPanel = useFilterStore((state) => state.closeFilterPanel);
  const clearAllFilters = useFilterStore((state) => state.clearAllFilters);
  const filters = useFilterStore((state) => state.filters);
  const hasDue = useFilterStore((state) => state.filters.hasDue);
  const hasDiscount = useFilterStore((state) => state.filters.hasDiscount);
  const isDischarged = useFilterStore((state) => state.filters.isDischarged);
  const setHasDue = useFilterStore((state) => state.setHasDue);
  const setHasDiscount = useFilterStore((state) => state.setHasDiscount);
  const setIsDischarged = useFilterStore((state) => state.setIsDischarged);

  const activeCount = [
    filters.departmentId !== null,
    filters.doctorId !== null,
    filters.status !== "All",
    filters.dateRange !== "all",
    filters.search !== "",
    filters.hasDue !== null,
    filters.hasDiscount !== null,
    filters.isDischarged !== null,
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
      title="Admission Filters"
      subtitle="Department, doctor, status & billing"
      titleId="filter-panel-title"
    >
      <div className="clinic-drawer-card space-y-4">
        <DepartmentFilter />
        <DoctorFilter />
      </div>

      <div className="clinic-drawer-card space-y-4">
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

        <FinancialFilterSelect
          label="Discharged"
          icon={BadgeCheck}
          value={isDischarged}
          onChange={setIsDischarged}
          activeLabel="Discharged patients"
        />
      </div>
    </FilterDrawerShell>
  );
};

export default Filters;
