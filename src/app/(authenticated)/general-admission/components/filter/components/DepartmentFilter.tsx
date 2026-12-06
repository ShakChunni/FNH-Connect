"use client";

import React, { useRef, useState } from "react";
import { ChevronDown, Building2, Check } from "lucide-react";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { useFetchDepartments } from "../../../hooks";
import { useFilterStore } from "../../../stores/filterStore";

/**
 * Department Filter Dropdown
 * Uses DropdownPortal for proper positioning
 */
export const DepartmentFilter: React.FC = () => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const { data: departments = [] } = useFetchDepartments();
  const departmentId = useFilterStore((state) => state.filters.departmentId);
  const setDepartmentId = useFilterStore((state) => state.setDepartmentId);

  const selectedDepartment = departments.find((d) => d.id === departmentId);
  const displayLabel = selectedDepartment?.name || "All Departments";

  const handleSelect = (id: number | null) => {
    setDepartmentId(id);
    setIsOpen(false);
  };

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <Building2 aria-hidden className="w-3.5 h-3.5 text-clinic" />
        Department
      </label>

      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`w-full min-h-11 flex items-center justify-between gap-2 px-3.5 py-2.5
          bg-white border rounded-xl shadow-2xs
          text-sm text-slate-700
          hover:border-clinic-line hover:bg-clinic-soft/40
          focus:outline-none focus:ring-2 focus:ring-clinic/15 focus:border-clinic
          transition-colors ${
            isOpen
              ? "border-clinic ring-2 ring-clinic/15"
              : departmentId
                ? "border-clinic-line bg-clinic-soft/30"
                : "border-slate-200"
          }`}
      >
        <span
          className={
            departmentId ? "text-clinic-ink font-semibold" : "text-slate-500"
          }
        >
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-clinic" : ""
          }`}
        />
      </button>

      <DropdownPortal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        buttonRef={buttonRef}
        className="min-w-[200px]"
      >
        <div role="listbox" className="p-1 max-h-[280px] overflow-y-auto">
          <button
            type="button"
            role="option"
            aria-selected={departmentId === null}
            onClick={() => handleSelect(null)}
            className={`w-full flex items-center justify-between text-left px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
              departmentId === null
                ? "bg-clinic text-white font-semibold"
                : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
            }`}
          >
            <span>All Departments</span>
            {departmentId === null && <Check aria-hidden className="size-4 shrink-0" />}
          </button>

          {departments.map((dept) => (
            <button
              key={dept.id}
              type="button"
              role="option"
              aria-selected={departmentId === dept.id}
              onClick={() => handleSelect(dept.id)}
              className={`mt-0.5 w-full flex items-center justify-between text-left px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
                departmentId === dept.id
                  ? "bg-clinic text-white font-semibold"
                  : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
              }`}
            >
              <span className="truncate">{dept.name}</span>
              {departmentId === dept.id && <Check aria-hidden className="size-4 shrink-0" />}
            </button>
          ))}
        </div>
      </DropdownPortal>
    </div>
  );
};

export default DepartmentFilter;
