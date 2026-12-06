"use client";

import React, { useState, useRef } from "react";
import { ChevronDown, Check, Users, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { DropdownPortal } from "@/components/ui/DropdownPortal";

export interface StaffFilterOption {
  id: number;
  fullName: string;
  role: string;
}

interface StaffFilterProps {
  staff: StaffFilterOption[];
  currentStaffId: number | null;
  onStaffChange: (staffId: number | null) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  dropdownClassName?: string;
  showAllOption?: boolean;
}

export const StaffFilter: React.FC<StaffFilterProps> = ({
  staff,
  currentStaffId,
  onStaffChange,
  disabled = false,
  placeholder = "All Staff",
  className,
  dropdownClassName = "min-w-[220px] max-w-[280px]",
  showAllOption = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);

  const filteredStaff = staff.filter(
    (s) =>
      s.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedStaff = staff.find((s) => s.id === currentStaffId);

  const handleSelect = (staffId: number | null) => {
    onStaffChange(staffId);
    setIsOpen(false);
    setSearchTerm("");
  };

  return (
    <div className={cn("relative", className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          "flex items-center justify-between gap-2 px-3.5 h-10 w-full",
          "bg-white border border-slate-200 rounded-xl shadow-2xs",
          "text-sm font-semibold text-slate-700",
          "hover:border-clinic-line hover:bg-clinic-soft/40",
          "focus:outline-none focus:ring-2 focus:ring-clinic/15 focus:border-clinic",
          "transition-colors duration-150 cursor-pointer",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          isOpen && "ring-2 ring-clinic/15 border-clinic",
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="truncate">
            {selectedStaff ? selectedStaff.fullName : placeholder}
          </span>
        </div>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-slate-500 transition-transform duration-200 shrink-0",
            isOpen && "rotate-180"
          )}
        />
      </button>

      <DropdownPortal
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          setSearchTerm("");
        }}
        buttonRef={buttonRef}
        className={dropdownClassName}
      >
        <div className="py-1">
          {/* Search */}
          <div className="px-2 py-2 border-b border-slate-100">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search staff..."
                className="h-9 w-full pl-8 pr-2.5 bg-slate-50 border border-slate-100 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-fnh-blue/20"
                autoFocus
              />
            </div>
          </div>

          {showAllOption ? (
            <>
              {/* All Staff Option */}
              <button
                type="button"
                onClick={() => handleSelect(null)}
                className={cn(
                  "mx-1 w-[calc(100%-0.5rem)] flex items-center justify-between gap-2 px-2.5 py-2 min-h-9 rounded-lg text-left",
                  "text-xs font-medium",
                  "transition-colors cursor-pointer",
                  currentStaffId === null
                    ? "bg-clinic text-white font-semibold"
                    : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink",
                )}
              >
                <span>{placeholder}</span>
                {currentStaffId === null && (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>

              <div className="h-px bg-slate-100 my-1" />
            </>
          ) : null}

          {/* Staff Options */}
          <div className="max-h-[260px] overflow-y-auto">
            {filteredStaff.map((member) => {
              const isSelected = member.id === currentStaffId;

              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => handleSelect(member.id)}
                  className={cn(
                    "mx-1 mb-0.5 w-[calc(100%-0.5rem)] flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left",
                    "text-xs",
                    "transition-colors cursor-pointer",
                    isSelected
                      ? "bg-clinic text-white font-semibold"
                      : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate">{member.fullName}</p>
                    <p
                      className={cn(
                        "text-2xs truncate uppercase tracking-tight",
                        isSelected ? "text-white/80" : "text-slate-500",
                      )}
                    >
                      {member.role}
                    </p>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}

            {filteredStaff.length === 0 && (
              <div className="px-3 py-4 text-center text-xs text-slate-500">
                No staff found
              </div>
            )}
          </div>
        </div>
      </DropdownPortal>
    </div>
  );
};
