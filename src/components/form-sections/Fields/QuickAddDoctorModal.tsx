"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Phone,
  Sparkles,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import { api } from "@/lib/axios";
import { ModalShell } from "@/components/ui/ModalShell";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { useNotification } from "@/hooks/useNotification";
import {
  DOCTOR_RANKS,
  type DoctorDirectoryEntry,
  type DoctorRankOption,
  type DoctorRankValue,
  type SimilarDoctorMatch,
  buildFormattedDoctorName,
  findSimilarDoctors,
  getDoctorRankOrder,
  splitDoctorSearchPrefill,
} from "@/lib/doctorRank";

export interface CreatedDoctorOption {
  id: number;
  fullName: string;
  role: string;
  specialization: string | null;
}

interface QuickAddDoctorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSearch?: string;
  existingDoctors: readonly DoctorDirectoryEntry[];
  onDoctorSelected: (doctor: CreatedDoctorOption) => void;
}

const RANK_CHIP_ORDER: readonly DoctorRankValue[] = [
  "Dr.",
  "Asst. Prof. Dr.",
  "Associate Prof. Dr.",
  "Prof. Dr.",
  "Asst. Director Dr.",
  "",
];

const RANK_CHIP_LABELS: Record<
  DoctorRankValue,
  { short: string; caption: string }
> = {
  "Dr.": { short: "Dr.", caption: "Doctor" },
  "Asst. Prof. Dr.": { short: "Asst. Prof.", caption: "Asst. Prof. Dr." },
  "Associate Prof. Dr.": { short: "Assoc. Prof.", caption: "Assoc. Prof. Dr." },
  "Prof. Dr.": { short: "Prof. Dr.", caption: "Professor" },
  "Asst. Director Dr.": { short: "Asst. Director", caption: "Asst. Director" },
  "": { short: "Custom", caption: "No prefix" },
};

const QUICK_SPECIALTIES = [
  "Gynecology",
  "Medicine",
  "Surgery",
  "Pediatrics",
  "Cardiology",
  "Orthopedics",
] as const;

const RANK_CHIPS: readonly (DoctorRankOption & {
  value: DoctorRankValue;
  shortLabel: string;
  caption: string;
})[] = RANK_CHIP_ORDER.map((rankValue) => {
  const meta =
    DOCTOR_RANKS.find((item) => item.value === rankValue) ?? DOCTOR_RANKS[0];
  const display = RANK_CHIP_LABELS[rankValue];
  return {
    ...meta,
    value: rankValue,
    shortLabel: display.short,
    caption: display.caption,
  };
});

export const QuickAddDoctorModal: React.FC<QuickAddDoctorModalProps> = ({
  isOpen,
  onClose,
  initialSearch = "",
  existingDoctors,
  onDoctorSelected,
}) => {
  const queryClient = useQueryClient();
  const { showNotification } = useNotification();
  const firstNameInputRef = useRef<HTMLInputElement>(null);

  const [rank, setRank] = useState<DoctorRankValue>("Dr.");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [confirmedDistinct, setConfirmedDistinct] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverMatches, setServerMatches] = useState<SimilarDoctorMatch[]>([]);

  // Reset & prefill smartly when opened
  useEffect(() => {
    if (!isOpen) return;
    const prefill = splitDoctorSearchPrefill(initialSearch);
    setRank(prefill.rank);
    setFirstName(prefill.firstName);
    setLastName(prefill.lastName);
    setSpecialization("");
    setPhoneNumber("");
    setConfirmedDistinct(false);
    setServerError(null);
    setServerMatches([]);
    setIsSubmitting(false);

    const rafId = requestAnimationFrame(() => {
      firstNameInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, initialSearch]);

  const formatted = useMemo(
    () => buildFormattedDoctorName(rank, firstName, lastName),
    [rank, firstName, lastName],
  );

  const activeRankMeta = useMemo(
    () => RANK_CHIPS.find((item) => item.value === rank) ?? RANK_CHIPS[0],
    [rank],
  );

  // Live similarity / duplicate check against loaded doctors
  const clientMatches = useMemo(() => {
    if (!formatted.fullName) return [];
    return findSimilarDoctors(formatted.fullName, existingDoctors, 4);
  }, [formatted.fullName, existingDoctors]);

  // Merge client and server matches (deduped by id)
  const allMatches = useMemo(() => {
    const byId = new Map<number, SimilarDoctorMatch>();
    for (const match of [...serverMatches, ...clientMatches]) {
      const existing = byId.get(match.id);
      if (!existing || match.score > existing.score) {
        byId.set(match.id, match);
      }
    }
    return Array.from(byId.values())
      .sort((a, b) => {
        if (a.matchType !== b.matchType) {
          return a.matchType === "exact" ? -1 : 1;
        }
        return b.score - a.score;
      })
      .slice(0, 4);
  }, [clientMatches, serverMatches]);

  const exactMatch = useMemo(
    () => allMatches.find((m) => m.matchType === "exact") ?? null,
    [allMatches],
  );
  const similarMatches = useMemo(
    () => allMatches.filter((m) => m.matchType === "similar" && m.isActive),
    [allMatches],
  );

  // Reset confirmation whenever the typed name or rank changes
  useEffect(() => {
    setConfirmedDistinct(false);
    setServerError(null);
    setServerMatches([]);
  }, [firstName, lastName, rank]);

  const hasValidName = useMemo(() => {
    const trimmed = firstName.trim();
    return trimmed.length >= 2 && /[a-zA-Z]{2,}/.test(trimmed);
  }, [firstName]);

  const canSubmit =
    hasValidName &&
    !exactMatch &&
    (similarMatches.length === 0 || confirmedDistinct) &&
    !isSubmitting;

  const handleSafeClose = useCallback(() => {
    if (!isSubmitting) {
      onClose();
    }
  }, [isSubmitting, onClose]);

  const handleUseExisting = useCallback(
    (match: SimilarDoctorMatch) => {
      if (!match.isActive) return;
      onDoctorSelected({
        id: match.id,
        fullName: match.fullName,
        role: "Doctor",
        specialization: match.specialization,
      });
      showNotification(`Selected existing doctor: ${match.fullName}`, "info");
      onClose();
    },
    [onDoctorSelected, onClose, showNotification],
  );

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    setServerError(null);

    try {
      const response = await api.post<{
        success: boolean;
        data?: CreatedDoctorOption;
        error?: string;
      }>("/staff/doctors", {
        rank,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        specialization: specialization.trim(),
        phoneNumber: phoneNumber.trim(),
        confirmNotDuplicate: confirmedDistinct,
      });

      const created = response.data.data;
      if (!response.data.success || !created) {
        throw new Error(response.data.error || "Failed to add doctor");
      }

      // Immediately merge into the cached doctors list in proper rank order
      queryClient.setQueryData<CreatedDoctorOption[]>(["doctors"], (prev) => {
        if (!prev) return [created];
        if (prev.some((d) => d.id === created.id)) return prev;
        return [...prev, created].sort((a, b) => {
          const isSelfA = a.role.toLowerCase() === "self";
          const isSelfB = b.role.toLowerCase() === "self";
          if (isSelfA !== isSelfB) return isSelfA ? -1 : 1;
          const rankDiff =
            getDoctorRankOrder(a.fullName) - getDoctorRankOrder(b.fullName);
          if (rankDiff !== 0) return rankDiff;
          return a.fullName.localeCompare(b.fullName);
        });
      });

      queryClient.invalidateQueries({ queryKey: ["doctors"] });
      queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });

      onDoctorSelected(created);
      showNotification(`${created.fullName} added and selected`, "success");
      onClose();
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        const data = error.response.data as {
          error?: string;
          matches?: SimilarDoctorMatch[];
        };
        if (Array.isArray(data?.matches) && data.matches.length > 0) {
          setServerMatches(data.matches);
        }
        setServerError(
          data?.error ||
            "A matching doctor already exists. Please review the suggestions below.",
        );
      } else {
        const message =
          error instanceof Error ? error.message : "Failed to add doctor";
        setServerError(message);
        showNotification(message, "error");
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [
    canSubmit,
    rank,
    firstName,
    lastName,
    specialization,
    phoneNumber,
    confirmedDistinct,
    queryClient,
    onDoctorSelected,
    onClose,
    showNotification,
  ]);

  // Prevent Enter key from accidentally submitting a parent Admission/Pathology form
  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        if (canSubmit) {
          void handleSubmit();
        }
      }
    },
    [canSubmit, handleSubmit],
  );

  const inputClass =
    "w-full h-11 px-3.5 text-sm text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-xl focus:outline-none focus:border-clinic focus:ring-2 focus:ring-clinic/20 transition-colors placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500";

  const previewPlaceholder = rank
    ? `${rank} Farhana Akter`
    : "Farhana Akter";

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={handleSafeClose}
      ariaLabel="Add new doctor"
      overlayClassName="z-[105000]"
      className="w-full max-w-[34rem] max-h-[92dvh] flex flex-col overflow-hidden rounded-2xl"
    >
      <ModalHeader
        icon={UserPlus}
        iconColor="portal"
        title="Add new doctor"
        subtitle="Standardized to match hospital directory & receipts"
        onClose={handleSafeClose}
        isDisabled={isSubmitting}
      />

      <div
        className="clinic-dialog-body flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.stopPropagation();
          }
        }}
      >
        {/* Top Identity Card */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
          {/* Interactive Rank / Title Chips */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Award className="w-3.5 h-3.5 text-clinic" />
                Rank / Title<span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] font-medium text-slate-500">
                {rank ? `Prefix: ${rank}` : "No automatic prefix"}
              </span>
            </div>

            <div
              role="group"
              aria-label="Doctor rank or title"
              className="grid grid-cols-2 sm:grid-cols-3 gap-2"
            >
              {RANK_CHIPS.map((option) => {
                const isSelected = rank === option.value;
                return (
                  <button
                    key={option.value || "custom"}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isSubmitting}
                    onClick={() => setRank(option.value)}
                    className={`group relative flex items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                      isSelected
                        ? "border-clinic bg-clinic-soft text-clinic-ink ring-1 ring-clinic/25 shadow-2xs"
                        : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-clinic-line hover:bg-white hover:text-slate-900"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold leading-tight truncate">
                        {option.shortLabel}
                      </div>
                      <div
                        className={`text-[11px] leading-tight mt-0.5 truncate ${
                          isSelected ? "text-clinic-ink/75" : "text-slate-400"
                        }`}
                      >
                        {option.caption}
                      </div>
                    </div>
                    <span
                      className={`flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? "border-clinic bg-clinic text-white"
                          : "border-slate-300 bg-white text-transparent group-hover:border-clinic-line"
                      }`}
                    >
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* First & Last Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="quick-add-doctor-first"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                First Name<span className="text-rose-500">*</span>
              </label>
              <input
                ref={firstNameInputRef}
                id="quick-add-doctor-first"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="e.g., Farhana or Md. Abdul"
                disabled={isSubmitting}
                autoComplete="off"
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="quick-add-doctor-last"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Last Name
              </label>
              <input
                id="quick-add-doctor-last"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="e.g., Akter"
                disabled={isSubmitting}
                autoComplete="off"
                className={inputClass}
              />
            </div>
          </div>

          {/* Integrated Live Directory Preview */}
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
              hasValidName
                ? "border-clinic-line bg-clinic-soft/80"
                : "border-dashed border-slate-200 bg-slate-50/70"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex size-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                  hasValidName
                    ? "border-clinic-line bg-white text-clinic shadow-2xs"
                    : "border-slate-200/80 bg-white text-slate-400"
                }`}
              >
                <Stethoscope className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 leading-tight">
                  Directory &amp; receipt preview
                </p>
                <p
                  className={`text-sm font-semibold truncate mt-0.5 ${
                    hasValidName ? "text-clinic-ink" : "text-slate-400 font-normal"
                  }`}
                >
                  {hasValidName ? formatted.fullName : previewPlaceholder}
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                hasValidName
                  ? "border-clinic-line bg-white text-clinic-ink"
                  : "border-slate-200 bg-white text-slate-500"
              }`}
            >
              {hasValidName && (
                <CheckCircle2 className="size-3 text-clinic shrink-0" />
              )}
              {activeRankMeta.shortLabel}
            </span>
          </div>
        </section>

        {/* Exact Duplicate Blocker */}
        {exactMatch && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50/90 p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <AlertTriangle className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-rose-950">
                  {exactMatch.isActive
                    ? "This doctor is already in the directory"
                    : "This doctor already exists (currently inactive)"}
                </p>
                <p className="text-xs text-rose-700 mt-0.5">
                  {exactMatch.isActive
                    ? "Use the existing record below instead of creating a duplicate."
                    : "Ask an administrator to reactivate this doctor in User Management."}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200/90 bg-white px-3.5 py-2.5 shadow-2xs">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {exactMatch.fullName}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {exactMatch.specialization || "Doctor"}
                </p>
              </div>
              {exactMatch.isActive && (
                <button
                  type="button"
                  onClick={() => handleUseExisting(exactMatch)}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-clinic px-3.5 py-2 text-xs font-semibold text-white hover:bg-clinic-hover transition-colors cursor-pointer"
                >
                  <Check className="size-3.5" />
                  Use existing doctor
                </button>
              )}
            </div>
          </div>
        )}

        {/* Similar / "Did you mean?" Warning */}
        {!exactMatch && similarMatches.length > 0 && (
          <div
            role="status"
            className="rounded-2xl border border-amber-200/90 bg-amber-50/85 p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Sparkles className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-amber-950">
                  Did you mean an existing doctor?
                </p>
                <p className="text-xs text-amber-800/90 mt-0.5">
                  Select a close match below to avoid duplicate directory records.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              {similarMatches.map((match) => (
                <div
                  key={match.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-white px-3 py-2.5 shadow-2xs"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                      {match.fullName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {match.specialization || "Doctor"} · {match.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUseExisting(match)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-clinic-line bg-clinic-soft px-3 py-1.5 text-xs font-semibold text-clinic-ink hover:bg-clinic hover:text-white hover:border-clinic transition-colors cursor-pointer"
                  >
                    <Check className="size-3" />
                    Select
                  </button>
                </div>
              ))}
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-white/80 px-3 py-2.5 cursor-pointer select-none transition-colors hover:bg-white">
              <input
                type="checkbox"
                checked={confirmedDistinct}
                onChange={(e) => setConfirmedDistinct(e.target.checked)}
                className="mt-0.5 size-4 rounded accent-clinic cursor-pointer shrink-0"
              />
              <span className="text-xs font-medium text-amber-950 leading-snug">
                I checked the matches above —{" "}
                <span className="font-semibold">{formatted.fullName}</span> is a
                different doctor
              </span>
            </label>
          </div>
        )}

        {/* Server error if any */}
        {serverError && !exactMatch && similarMatches.length === 0 && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            {serverError}
          </div>
        )}

        {/* Subtle Divider */}
        <div className="flex items-center gap-3 px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Optional details
          </span>
          <div className="h-px flex-1 bg-slate-200/80" />
        </div>

        {/* Optional Details Card */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="quick-add-doctor-spec"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Specialization
              </label>
              <input
                id="quick-add-doctor-spec"
                type="text"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="e.g., Gynecology, Medicine"
                disabled={isSubmitting}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="quick-add-doctor-phone"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
              >
                <Phone className="size-3 text-slate-400" />
                Phone Number
              </label>
              <input
                id="quick-add-doctor-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="01XXXXXXXXX"
                disabled={isSubmitting}
                className={inputClass}
              />
            </div>
          </div>

          {/* Quick-tap common specialties */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-medium text-slate-400 mr-1">
              Quick fill:
            </span>
            {QUICK_SPECIALTIES.map((spec) => {
              const isActive =
                specialization.trim().toLowerCase() === spec.toLowerCase();
              return (
                <button
                  key={spec}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setSpecialization(isActive ? "" : spec)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                    isActive
                      ? "border-clinic bg-clinic-soft text-clinic-ink"
                      : "border-slate-200 bg-slate-50/80 text-slate-600 hover:border-clinic-line hover:bg-clinic-soft/60 hover:text-clinic-ink"
                  }`}
                >
                  {spec}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <ModalFooter
        onCancel={handleSafeClose}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        isDisabled={!canSubmit}
        cancelText="Cancel"
        submitText="Add & Select Doctor"
        loadingText="Adding..."
        submitIcon={UserPlus}
        theme="portal"
      />
    </ModalShell>
  );
};

export default QuickAddDoctorModal;
