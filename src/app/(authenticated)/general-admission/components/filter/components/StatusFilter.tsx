"use client";

import React, { useRef, useState } from "react";
import { ChevronDown, Activity, Check } from "lucide-react";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { useFilterStore } from "../../../stores/filterStore";
import { ADMISSION_STATUS_OPTIONS, AdmissionStatus } from "../../../types";
import { TONE_DOT } from "@/lib/statusStyles";

/**
 * Status Filter Dropdown
 * Filters by admission status
 */
export const StatusFilter: React.FC = () => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const status = useFilterStore((state) => state.filters.status);
  const setStatus = useFilterStore((state) => state.setStatus);

  const selectedStatus = ADMISSION_STATUS_OPTIONS.find(
    (s) => s.value === status,
  );
  const displayLabel = selectedStatus?.label || "All Status";

  const handleSelect = (value: AdmissionStatus | "All") => {
    setStatus(value);
    setIsOpen(false);
  };

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <Activity aria-hidden className="w-3.5 h-3.5 text-clinic" />
        Status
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
              : status !== "All"
                ? "border-clinic-line bg-clinic-soft/30"
                : "border-slate-200"
          }`}
      >
        <div className="flex items-center gap-2">
          {selectedStatus && (
            <span
              className={`w-2 h-2 rounded-full ${TONE_DOT[selectedStatus.tone]}`}
            />
          )}
          <span
            className={
              status !== "All" ? "text-clinic-ink font-semibold" : "text-slate-500"
            }
          >
            {displayLabel}
          </span>
        </div>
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
            aria-selected={status === "All"}
            onClick={() => handleSelect("All")}
            className={`w-full flex items-center justify-between text-left px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
              status === "All"
                ? "bg-clinic text-white font-semibold"
                : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
            }`}
          >
            <span>All Status</span>
            {status === "All" && <Check aria-hidden className="size-4 shrink-0" />}
          </button>

          {ADMISSION_STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={status === option.value}
              onClick={() => handleSelect(option.value)}
              className={`mt-0.5 w-full flex items-center justify-between text-left px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
                status === option.value
                  ? "bg-clinic text-white font-semibold"
                  : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    status === option.value
                      ? "bg-white"
                      : TONE_DOT[option.tone]
                  }`}
                />
                <span>{option.label}</span>
              </div>
              {status === option.value && <Check aria-hidden className="size-4 shrink-0" />}
            </button>
          ))}
        </div>
      </DropdownPortal>
    </div>
  );
};

export default StatusFilter;
