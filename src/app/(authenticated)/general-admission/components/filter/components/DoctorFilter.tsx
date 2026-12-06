"use client";

import React, { useRef, useState } from "react";
import { ChevronDown, Stethoscope, Check } from "lucide-react";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { useFetchDoctors } from "../../../hooks";
import { useFilterStore } from "../../../stores/filterStore";

/**
 * Doctor Filter Dropdown
 * Uses DropdownPortal for proper positioning
 */
export const DoctorFilter: React.FC = () => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const { data: doctors = [] } = useFetchDoctors();
  const doctorId = useFilterStore((state) => state.filters.doctorId);
  const setDoctorId = useFilterStore((state) => state.setDoctorId);

  const selectedDoctor = doctors.find((d) => d.id === doctorId);
  const displayLabel = selectedDoctor?.fullName || "All Doctors";

  const handleSelect = (id: number | null) => {
    setDoctorId(id);
    setIsOpen(false);
  };

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <Stethoscope aria-hidden className="w-3.5 h-3.5 text-clinic" />
        Doctor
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
              : doctorId
                ? "border-clinic-line bg-clinic-soft/30"
                : "border-slate-200"
          }`}
      >
        <span
          className={doctorId ? "text-clinic-ink font-semibold" : "text-slate-500"}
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
            aria-selected={doctorId === null}
            onClick={() => handleSelect(null)}
            className={`w-full flex items-center justify-between text-left px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
              doctorId === null
                ? "bg-clinic text-white font-semibold"
                : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
            }`}
          >
            <span>All Doctors</span>
            {doctorId === null && <Check aria-hidden className="size-4 shrink-0" />}
          </button>

          {doctors.map((doctor) => (
            <button
              key={doctor.id}
              type="button"
              role="option"
              aria-selected={doctorId === doctor.id}
              onClick={() => handleSelect(doctor.id)}
              className={`mt-0.5 w-full flex items-center justify-between gap-2 text-left px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
                doctorId === doctor.id
                  ? "bg-clinic text-white font-semibold"
                  : "text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
              }`}
            >
              <div className="flex flex-col min-w-0">
                <span className="truncate">{doctor.fullName}</span>
                {doctor.specialization && (
                  <span
                    className={`text-xs truncate ${
                      doctorId === doctor.id ? "text-white/80" : "text-slate-500"
                    }`}
                  >
                    {doctor.specialization}
                  </span>
                )}
              </div>
              {doctorId === doctor.id && <Check aria-hidden className="size-4 shrink-0" />}
            </button>
          ))}
        </div>
      </DropdownPortal>
    </div>
  );
};

export default DoctorFilter;
