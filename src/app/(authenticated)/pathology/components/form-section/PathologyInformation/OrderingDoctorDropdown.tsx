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
  Check,
  ChevronDown,
  UserCircle2,
  Stethoscope,
  Search,
  UserPlus,
  Sparkles,
  X,
} from "lucide-react";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useAuth } from "@/app/AuthContext";
import { isAdminRole, isReceptionistRole } from "@/lib/roles";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import {
  QuickAddDoctorModal,
  type CreatedDoctorOption,
} from "@/components/form-sections/Fields/QuickAddDoctorModal";
import { findSimilarDoctors } from "@/lib/doctorRank";
import { useFetchDoctors } from "../../../hooks";

interface Doctor {
  id: number;
  fullName: string;
  specialization: string | null;
  role: string;
}

interface OrderingDoctorDropdownProps {
  value: number | null;
  onSelect: (value: number | null) => void;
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
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled) onSelect(doctor.id);
        }}
        className={`w-full text-left px-2.5 py-2 transition-colors duration-150 rounded-xl flex items-center gap-2.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
          isSelected
            ? "bg-clinic-soft text-clinic-ink ring-1 ring-inset ring-clinic-line"
            : "text-slate-700 hover:bg-clinic-soft/70 hover:text-clinic-ink"
        }`}
      >
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
            isSelf
              ? "border-emerald-200/80 bg-emerald-50 text-emerald-700"
              : isSelected
                ? "border-clinic-line bg-white text-clinic"
                : "border-slate-200/80 bg-slate-50 text-clinic"
          }`}
        >
          {isSelf ? <UserCircle2 size={16} /> : <Stethoscope size={16} />}
        </span>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-semibold truncate">
              {isSelf ? "Self" : doctor.fullName}
            </span>
            {badge && (
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                {badge}
              </span>
            )}
          </div>
          <div className="text-[11px] sm:text-xs text-slate-500 truncate mt-0.5">
            {isSelf
              ? "Patient (self-referred)"
              : doctor.specialization || "Doctor"}
          </div>
        </div>

        {isSelected && (
          <Check size={16} className="shrink-0 text-clinic" />
        )}
      </button>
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

const OrderingDoctorDropdown: React.FC<OrderingDoctorDropdownProps> = ({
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
  const searchInputRef = useRef<HTMLInputElement>(null);

  const {
    data: allStaff = [],
    isLoading,
    isError,
    refetch,
  } = useFetchDoctors();

  const toggleDropdown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;
      setIsOpen((prev) => !prev);
    },
    [disabled],
  );

  const closeDropdown = useCallback(() => {
    setIsOpen(false);
    setSearchTerm("");
  }, []);

  const handleSelect = useCallback(
    (doctorId: number) => {
      if (disabled) return;
      onSelect(doctorId);
      closeDropdown();
    },
    [onSelect, disabled, closeDropdown],
  );

  const handleOpenAddModal = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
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
      onSelect(doctor.id);
    },
    [onSelect],
  );

  // Focus search input when dropdown opens
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm("");
      return;
    }
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  // Filter staff - "Self" should appear first, then doctors
  const { selfEntry, doctors } = useMemo(() => {
    const self = allStaff.find((staff) => staff.role.toLowerCase() === "self");
    const doctorList = allStaff.filter(
      (staff) => staff.role.toLowerCase() !== "self",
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

  const showSelfOption = Boolean(
    selfEntry &&
      (!searchTerm.trim() ||
        "self".includes(searchTerm.trim().toLowerCase())),
  );

  const visibleCount = filteredDoctors.length + (showSelfOption ? 1 : 0);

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
        disabled={disabled}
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
            "Select ordering doctor"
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
        <div
          className="bg-white overflow-hidden w-full sm:min-w-[320px]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Search Input - always visible when loaded */}
          {!isLoading && !isError && (
            <div className="sticky top-0 bg-slate-50/95 z-10 p-2.5 border-b border-slate-200/80">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search doctors by name or specialty..."
                  value={searchTerm}
                  onChange={handleSearchChange}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                    }
                  }}
                  className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 focus:border-clinic focus:ring-2 focus:ring-clinic/20 focus:outline-none text-sm bg-white transition-colors placeholder:text-slate-400"
                />
                {searchTerm && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSearchTerm("");
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex size-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <div className="mt-1.5 px-0.5 text-[11px] font-medium text-slate-500 flex items-center justify-between tabular-nums">
                <span>
                  {visibleCount} {visibleCount === 1 ? "option" : "options"}
                </span>
                {searchTerm.trim() && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSearchTerm("");
                      searchInputRef.current?.focus();
                    }}
                    className="text-clinic-ink hover:underline font-semibold cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Doctors List */}
          <div
            className="overflow-y-auto p-1.5 space-y-0.5"
            style={{
              maxHeight: isMobile ? "220px" : "268px",
            }}
          >
            {isError ? (
              <div role="alert" className="p-6 text-center">
                <p className="text-sm font-medium text-red-700">
                  Could not load doctors.
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    refetch();
                  }}
                  className="mt-2 h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : isLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Loading doctors...
              </div>
            ) : (
              <>
                {/* Self Option */}
                {showSelfOption && selfEntry && (
                  <>
                    <DoctorItem
                      doctor={selfEntry}
                      isSelected={value === selfEntry.id}
                      onSelect={handleSelect}
                      disabled={disabled}
                      isSelf={true}
                    />
                    {filteredDoctors.length > 0 && (
                      <div className="border-t border-slate-100 my-1.5 mx-2" />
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

                {/* Fuzzy "Did you mean?" Suggestions */}
                {filteredDoctors.length === 0 &&
                  fuzzySuggestions.length > 0 && (
                    <div className="m-1 rounded-xl border border-amber-200/80 bg-amber-50/55 p-1.5 space-y-1">
                      <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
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
                      <p className="text-sm font-semibold text-slate-700">
                        No doctor matching &ldquo;{searchTerm.trim()}&rdquo;
                      </p>
                      {canAddDoctor ? (
                        <p className="text-xs text-slate-500 mt-1">
                          Use the button below to add them with standard rank formatting.
                        </p>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setSearchTerm("");
                          }}
                          type="button"
                          className="mt-2.5 text-clinic-ink text-xs font-semibold hover:underline cursor-pointer"
                        >
                          Clear search
                        </button>
                      )}
                    </div>
                  )}
              </>
            )}
          </div>

          {/* Sticky Add New Doctor Footer (Receptionist & higher) */}
          {canAddDoctor && !disabled && !isLoading && !isError && (
            <div className="border-t border-slate-200/80 bg-slate-50/90 p-2">
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-clinic-line bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-clinic-ink shadow-2xs hover:bg-clinic hover:text-white hover:border-clinic transition-colors cursor-pointer"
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

      {/* Quick Add Doctor Modal (ModalShell portals to document.body directly) */}
      {canAddDoctor && (
        <QuickAddDoctorModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          initialSearch={addPrefill}
          existingDoctors={doctors}
          onDoctorSelected={handleDoctorCreatedOrSelected}
        />
      )}
    </div>
  );
};

export default OrderingDoctorDropdown;
