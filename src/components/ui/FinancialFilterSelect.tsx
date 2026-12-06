"use client";

import { Check, ChevronDown } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { DropdownPortal } from "./DropdownPortal";

export interface FinancialFilterSelectProps {
  label: string;
  icon: LucideIcon;
  value: boolean | null;
  onChange: (value: boolean | null) => void;
  activeLabel: string;
}

export function FinancialFilterSelect({
  label,
  icon: Icon,
  value,
  onChange,
  activeLabel,
}: FinancialFilterSelectProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isActive = value === true;

  const handleSelect = (nextValue: boolean | null) => {
    onChange(nextValue);
    setIsOpen(false);
  };

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <Icon aria-hidden className="h-3.5 w-3.5 text-clinic" />
        {label}
      </label>

      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-700 shadow-2xs transition-colors duration-150 hover:border-clinic-line hover:bg-clinic-soft/40 focus:border-clinic focus:outline-none focus:ring-2 focus:ring-clinic/15 ${
          isOpen
            ? "border-clinic ring-2 ring-clinic/15"
            : isActive
              ? "border-clinic-line bg-clinic-soft/30"
              : "border-slate-200"
        }`}
      >
        <span className={isActive ? "font-semibold text-clinic-ink" : "text-slate-500"}>
          {isActive ? activeLabel : `All patients · ${label.toLowerCase()}`}
        </span>
        <ChevronDown
          aria-hidden
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-clinic" : ""
          }`}
        />
      </button>

      <DropdownPortal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        buttonRef={buttonRef}
        className="min-w-[240px]"
      >
        <div role="listbox" className="p-1">
          <button
            type="button"
            role="option"
            aria-selected={value === null}
            onClick={() => handleSelect(null)}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${
              value === null
                ? "bg-clinic font-semibold text-white"
                : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
            }`}
          >
            <span>All patients</span>
            {value === null && <Check aria-hidden className="size-4 shrink-0" />}
          </button>
          <button
            type="button"
            role="option"
            aria-selected={isActive}
            onClick={() => handleSelect(true)}
            className={`mt-0.5 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${
              isActive
                ? "bg-clinic font-semibold text-white"
                : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
            }`}
          >
            <span>{activeLabel}</span>
            {isActive && <Check aria-hidden className="size-4 shrink-0" />}
          </button>
        </div>
      </DropdownPortal>
    </div>
  );
}
