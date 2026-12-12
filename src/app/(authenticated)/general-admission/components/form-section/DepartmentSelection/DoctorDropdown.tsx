"use client";
import React, {
  useState,
  useRef,
  useCallback,
  useMemo,
  useEffect,
  memo,
} from "react";
import {
  ChevronDown,
  UserCircle2,
  Stethoscope,
  Search,
  UserPlus,
  Sparkles,
} from "lucide-react";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useAuth } from "@/app/AuthContext";
import { isAdminRole, isReceptionistRole } from "@/lib/roles";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { ClientPortal } from "@/components/ui/ClientPortal";
import {
  QuickAddDoctorModal,
  type CreatedDoctorOption,
} from "@/components/form-sections/Fields/QuickAddDoctorModal";
import { findSimilarDoctors } from "@/lib/doctorRank";
import { useFetchDoctors } from "../../../hooks";
import type { Doctor } from "../../../types";

interface DoctorDropdownProps {
  value: number | null;
  onSelect: (value: number | null, doctor?: Doctor) => void;
  disabled?: boolean;
  inputClassName?: string;
}

// Memoized doctor item component for performance
const DoctorItem = memo(
  ({
    doctor,
    isSelected,
    onSelect,
    disabled,
    isSelf,
    badge,
  }: {
    doctor: Doctor;
    isSelected: boolean;
    onSelect: (id: number) => void;
    disabled: boolean;
    isSelf: boolean;
    badge?: string;
  }) => {
    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) onSelect(doctor.id);
        }}
        className={`cursor-pointer px-3.5 py-2.5 transition-colors duration-150 rounded-lg mx-1 flex items-center gap-3 ${
          disabled
            ? "cursor-not-allowed text-slate-500"
            : isSelected
              ? "bg-clinic-soft text-clinic-ink border-l-4 border-clinic"
              : "text-slate-700 hover:bg-clinic-soft/75 hover:text-clinic-ink"
        }`}
      >
        {isSelf ? (
          <UserCircle2 size={18} className="shrink-0 text-emerald-700" />
        ) : (
          <Stethoscope size={18} className="shrink-0 text-clinic" />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-semibold truncate">
              {isSelf ? "Self" : doctor.fullName}
            </span>
            {badge && (
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                {badge}
              </span>
            )}
          </div>
          <div className="text-xs text-slate-500 truncate">
            {isSelf
              ? "Patient (self-referred)"
              : doctor.specialization || "Doctor"}
          </div>
        </div>
      </div>
    );
  },
  (prevProps, nextProps) =>
    prevProps.doctor.id === nextProps.doctor.id &&
    prevProps.doctor.fullName === nextProps.doctor.fullName &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.disabled === nextProps.disabled &&
    prevProps.badge === nextProps.badge,
);
DoctorItem.displayName = "DoctorItem";

const DoctorDropdown: React.FC<DoctorDropdownProps> = ({
  value,
  onSelect,
  disabled = false,
  inputClassName = "",
}) => {
  const isMobile = useIsMobile();
  const { user } = useAuth();
  const canAddDoctor = !!(
    user &&
    (isAdminRole(user.role) || isReceptionistRole(user.role))
  );

  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addPrefill, setAddPrefill] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);

  const { data: allStaff = [], isLoading } = useFetchDoctors();

  const toggleDropdown = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (disabled || isLoading) return;
      setIsOpen((prev) => !prev);
    },
    [disabled, isLoading],
  );

  const closeDropdown = useCallback(() => {
    setIsOpen(false);
    setSearchTerm("");
  }, []);

  const handleSelect = useCallback(
    (doctorId: number) => {
      if (disabled) return;
      const doc = allStaff.find((d) => d.id === doctorId);
      onSelect(doctorId, doc);
      closeDropdown();
    },
    [onSelect, disabled, closeDropdown, allStaff],
  );

  const handleOpenAddModal = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setAddPrefill(searchTerm.trim());
      setIsOpen(false);
      setSearchTerm("");
      setIsAddModalOpen(true);
    },
    [searchTerm],
  );

  const handleDoctorCreatedOrSelected = useCallback(
    (doctor: CreatedDoctorOption) => {
      const nameParts = doctor.fullName.trim().split(/\s+/);
      onSelect(doctor.id, {
        id: doctor.id,
        firstName: nameParts.slice(0, -1).join(" ") || doctor.fullName,
        lastName: nameParts.length > 1 ? nameParts[nameParts.length - 1] : "",
        fullName: doctor.fullName,
        role: doctor.role,
        specialization: doctor.specialization,
      });
    },
    [onSelect],
  );

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen) {
      const searchInput = document.querySelector(
        ".doctor-search-input-admission",
      ) as HTMLInputElement;
      if (searchInput) {
        setTimeout(() => {
          searchInput.focus();
        }, 50);
      }
    } else {
      setSearchTerm("");
    }
  }, [isOpen]);

  // Filter staff - "Self" should appear first, then doctors
  const { selfEntry, doctors } = useMemo(() => {
    const self = allStaff.find((staff) => staff.role?.toLowerCase() === "self");
    const doctorList = allStaff.filter(
      (staff) => staff.role?.toLowerCase() !== "self",
    );
    return { selfEntry: self, doctors: doctorList };
  }, [allStaff]);

  // Get selected doctor/self name
  const selectedDoctorName = useMemo(() => {
    if (value === null) return null;
    if (selfEntry && value === selfEntry.id) return "Self";
    const doctor = doctors.find((d) => d.id === value);
    return doctor ? doctor.fullName : null;
  }, [value, doctors, selfEntry]);

  // Filter doctors based on search
  const filteredDoctors = useMemo(() => {
    if (!searchTerm.trim()) return doctors;
    const lowerSearch = searchTerm.trim().toLowerCase();
    return doctors.filter(
      (doctor) =>
        doctor.fullName.toLowerCase().includes(lowerSearch) ||
        (doctor.specialization &&
          doctor.specialization.toLowerCase().includes(lowerSearch)),
    );
  }, [doctors, searchTerm]);

  // Fuzzy "Did you mean?" suggestions when direct substring search misses
  const fuzzySuggestions = useMemo(() => {
    if (!searchTerm.trim() || filteredDoctors.length > 0) return [];
    const matches = findSimilarDoctors(searchTerm, doctors, 3);
    return matches
      .map((match) => ({
        doctor: doctors.find((d) => d.id === match.id),
        reason: match.reason,
      }))
      .filter((item): item is { doctor: Doctor; reason: string } =>
        Boolean(item.doctor),
      );
  }, [searchTerm, filteredDoctors.length, doctors]);

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      e.stopPropagation();
      setSearchTerm(e.target.value);
    },
    [],
  );

  return (
    <div className="relative w-full">
      {/* Main Button */}
      <button
        ref={buttonRef}
        onClick={toggleDropdown}
        disabled={disabled || isLoading}
        type="button"
        className={`${inputClassName} flex justify-between items-center pr-3 cursor-pointer`}
      >
        <span
          className={`flex items-center gap-2 min-w-0 truncate ${
            value !== null
              ? "text-slate-700 font-normal"
              : "text-slate-500 font-light"
          } text-xs sm:text-sm`}
        >
          {isLoading ? (
            "Loading doctors..."
          ) : selectedDoctorName ? (
            <>
              {selfEntry && value === selfEntry.id ? (
                <UserCircle2 size={16} className="text-emerald-700 shrink-0" />
              ) : (
                <Stethoscope size={16} className="text-clinic shrink-0" />
              )}
              <span className="truncate">{selectedDoctorName}</span>
            </>
          ) : (
            "Select referring doctor"
          )}
        </span>
        <ChevronDown
          className={`transition-transform duration-200 text-slate-500 shrink-0 ${
            isOpen ? "rotate-180" : ""
          }`}
          size={16}
        />
      </button>

      {/* Dropdown Content via Portal */}
      <DropdownPortal
        isOpen={isOpen}
        onClose={closeDropdown}
        buttonRef={buttonRef}
        className="rounded-xl overflow-hidden"
      >
        <div className="bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden w-full sm:min-w-[300px]">
          {/* Search Input - always visible */}
          <div className="sticky top-0 bg-slate-50 z-10 p-3 border-b border-slate-200">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
              <input
                type="text"
                placeholder="Search doctors by name or specialty..."
                value={searchTerm}
                onChange={handleSearchChange}
                onClick={(e) => e.stopPropagation()}
                className="doctor-search-input-admission w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 focus:border-clinic focus:ring-2 focus:ring-clinic/20 focus:outline-none text-sm bg-white transition-colors placeholder:text-slate-400"
              />
            </div>
            <div className="mt-1.5 text-xs text-slate-500 flex items-center justify-between">
              <span>
                {filteredDoctors.length +
                  (selfEntry &&
                  (!searchTerm.trim() ||
                    "self".includes(searchTerm.trim().toLowerCase()))
                    ? 1
                    : 0)}{" "}
                options
              </span>
              {searchTerm && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchTerm("");
                  }}
                  className="text-clinic-ink hover:underline font-medium cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Doctors List */}
          <div
            className="overflow-y-auto p-1.5 space-y-0.5"
            style={{
              maxHeight: isMobile ? "220px" : "260px",
            }}
          >
            {/* Self Option */}
            {selfEntry &&
              (!searchTerm.trim() ||
                "self".includes(searchTerm.trim().toLowerCase())) && (
                <>
                  <DoctorItem
                    doctor={selfEntry}
                    isSelected={value === selfEntry.id}
                    onSelect={handleSelect}
                    disabled={disabled}
                    isSelf={true}
                  />
                  {filteredDoctors.length > 0 && (
                    <div className="border-t border-slate-100 my-1" />
                  )}
                </>
              )}

            {/* Doctor Options */}
            {filteredDoctors.map((doctor) => (
              <DoctorItem
                key={doctor.id}
                doctor={doctor}
                isSelected={value === doctor.id}
                onSelect={handleSelect}
                disabled={disabled}
                isSelf={false}
              />
            ))}

            {/* Fuzzy "Did you mean?" Suggestions when exact search yields 0 */}
            {filteredDoctors.length === 0 && fuzzySuggestions.length > 0 && (
              <div className="p-2 space-y-1.5">
                <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-amber-800">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  Did you mean?
                </div>
                {fuzzySuggestions.map(({ doctor }) => (
                  <DoctorItem
                    key={doctor.id}
                    doctor={doctor}
                    isSelected={value === doctor.id}
                    onSelect={handleSelect}
                    disabled={disabled}
                    isSelf={false}
                    badge="Similar"
                  />
                ))}
              </div>
            )}

            {/* Empty State */}
            {filteredDoctors.length === 0 &&
              fuzzySuggestions.length === 0 &&
              searchTerm.trim() && (
                <div className="px-4 py-6 text-center">
                  <p className="text-sm font-medium text-slate-600">
                    No doctor matching &ldquo;{searchTerm.trim()}&rdquo;
                  </p>
                  {canAddDoctor ? (
                    <p className="text-xs text-slate-500 mt-1">
                      Add them below with proper rank formatting.
                    </p>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSearchTerm("");
                      }}
                      type="button"
                      className="mt-2 text-clinic-ink text-xs font-semibold hover:underline cursor-pointer"
                    >
                      Clear search
                    </button>
                  )}
                </div>
              )}
          </div>

          {/* Sticky Add New Doctor Footer (Receptionist & higher) */}
          {canAddDoctor && !disabled && (
            <div className="border-t border-slate-200 bg-slate-50/80 p-2">
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-clinic-line bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-clinic-ink hover:bg-clinic hover:text-white hover:border-clinic transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {searchTerm.trim()
                    ? `Add "${searchTerm.trim()}" as new doctor`
                    : "Add new doctor"}
                </span>
              </button>
            </div>
          )}
        </div>
      </DropdownPortal>

      {/* Quick Add Doctor Modal */}
      {canAddDoctor && (
        <ClientPortal>
          <QuickAddDoctorModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            initialSearch={addPrefill}
            existingDoctors={doctors}
            onDoctorSelected={handleDoctorCreatedOrSelected}
          />
        </ClientPortal>
      )}
    </div>
  );
};

export default DoctorDropdown;
