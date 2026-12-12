"use client";

import React, { useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { DropdownPortal } from "./DropdownPortal";

export interface ClinicSelectOption<T extends string | number = string> {
  value: T;
  label: string;
  description?: string;
}

interface ClinicSelectProps<T extends string | number = string> {
  value: T;
  options: readonly ClinicSelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  dropdownClassName?: string;
  matchButtonWidth?: boolean;
  icon?: React.ElementType;
  size?: "sm" | "md";
}

/**
 * Global themed dropdown control powered by DropdownPortal.
 * Replaces native <select> controls so menus share consistent positioning,
 * clinic accents, keyboard dismissal, and smooth flicker-free transitions.
 */
export function ClinicSelect<T extends string | number = string>({
  value,
  options,
  onChange,
  placeholder = "Select option",
  disabled = false,
  ariaLabel,
  className,
  dropdownClassName = "min-w-[140px]",
  matchButtonWidth = true,
  icon: Icon,
  size = "md",
}: ClinicSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const selected = options.find((opt) => opt.value === value);

  const handleSelect = (nextValue: T) => {
    onChange(nextValue);
    setIsOpen(false);
  };

  return (
    <div
      className={cn(
        "relative",
        className?.includes("w-full") ? "block w-full" : "inline-block",
      )}
    >
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-xl border bg-white text-slate-800 shadow-2xs transition-colors",
          "border-slate-200 hover:border-clinic-line hover:bg-clinic-soft/40",
          "disabled:cursor-not-allowed disabled:opacity-50",
          isOpen && "border-clinic ring-2 ring-clinic/15",
          size === "sm"
            ? "min-h-10 px-3 text-xs font-semibold"
            : "min-h-11 px-3.5 text-sm font-medium",
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && <Icon aria-hidden className="size-4 shrink-0 text-slate-500" />}
          <span
            className={cn(
              "truncate tabular-nums",
              selected ? "text-slate-900" : "text-slate-500",
            )}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 shrink-0 text-slate-400 transition-transform duration-200",
            isOpen && "rotate-180 text-clinic",
          )}
        />
      </button>

      <DropdownPortal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        buttonRef={buttonRef}
        matchButtonWidth={matchButtonWidth}
        className={dropdownClassName}
      >
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="max-h-[280px] overflow-y-auto p-1"
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={String(option.value)}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelect(option.value)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors",
                  size === "sm" ? "text-xs font-semibold" : "text-sm",
                  isSelected
                    ? "bg-clinic text-white font-semibold"
                    : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate tabular-nums">{option.label}</span>
                  {option.description && (
                    <span
                      className={cn(
                        "block truncate text-xs",
                        isSelected ? "text-white/80" : "text-slate-500",
                      )}
                    >
                      {option.description}
                    </span>
                  )}
                </span>
                {isSelected && <Check aria-hidden className="size-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </DropdownPortal>
    </div>
  );
}

export default ClinicSelect;
