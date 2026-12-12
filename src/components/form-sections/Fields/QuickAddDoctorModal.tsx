"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Phone,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import { api } from "@/lib/axios";
import { ModalShell } from "@/components/ui/ModalShell";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ClinicSelect } from "@/components/ui/ClinicSelect";
import { useNotification } from "@/hooks/useNotification";
import {
  DOCTOR_RANKS,
  type DoctorDirectoryEntry,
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

const RANK_SELECT_OPTIONS = DOCTOR_RANKS.map((rank) => ({
  value: rank.value as DoctorRankValue,
  label: rank.label,
  description: rank.description,
}));

export const QuickAddDoctorModal: React.FC<QuickAddDoctorModalProps> = ({
  isOpen,
  onClose,
  initialSearch = "",
  existingDoctors,
  onDoctorSelected,
}) => {
  const queryClient = useQueryClient();
  const { showNotification } = useNotification();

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
  }, [isOpen, initialSearch]);

  const formatted = useMemo(
    () => buildFormattedDoctorName(rank, firstName, lastName),
    [rank, firstName, lastName],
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

  // Reset confirmation whenever the typed name changes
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

  const inputClass =
    "w-full h-11 px-3.5 text-sm text-slate-800 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-clinic focus:ring-2 focus:ring-clinic/20 transition-colors placeholder:text-slate-400";

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      className="w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-2xl"
    >
      <ModalHeader
        icon={UserPlus}
        iconColor="blue"
        title="Add New Doctor"
        subtitle="Formatted automatically to match the hospital directory"
        onClose={onClose}
        isDisabled={isSubmitting}
      />

      <div className="flex-1 overflow-y-auto bg-slate-50/70 p-5 sm:p-6 space-y-4">
        {/* Rank Selection */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
            <Award className="w-3.5 h-3.5 text-clinic" />
            Doctor Rank / Title<span className="text-red-500">*</span>
          </label>
          <ClinicSelect
            value={rank}
            options={RANK_SELECT_OPTIONS}
            onChange={(value) => setRank(value)}
            ariaLabel="Doctor rank"
            size="md"
            disabled={isSubmitting}
          />
        </div>

        {/* First & Last Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="quick-add-doctor-first"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              First Name<span className="text-red-500">*</span>
            </label>
            <input
              id="quick-add-doctor-first"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="e.g., Farhana or Md. Abdul"
              autoFocus
              disabled={isSubmitting}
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
              placeholder="e.g., Akter"
              disabled={isSubmitting}
              className={inputClass}
            />
          </div>
        </div>

        {/* Live Stored Format Preview */}
        {hasValidName && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-clinic-line bg-clinic-soft/75 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Stethoscope className="w-4 h-4 text-clinic shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">
                  Directory format preview
                </p>
                <p className="text-sm font-semibold text-clinic-ink truncate">
                  {formatted.fullName}
                </p>
              </div>
            </div>
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-clinic-ink border border-clinic-line">
              <CheckCircle2 className="w-3 h-3 text-clinic" />
              Standardized
            </span>
          </div>
        )}

        {/* Exact Duplicate Blocker */}
        {exactMatch && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-rose-900">
                  {exactMatch.isActive
                    ? "This doctor is already in the directory"
                    : "This doctor already exists (currently inactive)"}
                </p>
                <p className="text-xs text-rose-700 mt-0.5">
                  {exactMatch.isActive
                    ? "Select the existing doctor instead of adding a duplicate."
                    : "Ask an administrator to reactivate this doctor in User Management."}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-white px-3 py-2">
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
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-clinic px-3 py-1.5 text-xs font-semibold text-white hover:bg-clinic-hover transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Use existing
                </button>
              )}
            </div>
          </div>
        )}

        {/* Similar / "Did you mean?" Warning */}
        {!exactMatch && similarMatches.length > 0 && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-amber-950">
                  Did you mean an existing doctor?
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Check these close matches to avoid duplicate entries.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              {similarMatches.map((match) => (
                <div
                  key={match.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-amber-200/80 bg-white px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                      {match.fullName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {match.specialization || "Doctor"} · {match.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUseExisting(match)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-clinic-line bg-clinic-soft px-2.5 py-1.5 text-xs font-semibold text-clinic-ink hover:bg-clinic hover:text-white transition-colors cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Select
                  </button>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmedDistinct}
                onChange={(e) => setConfirmedDistinct(e.target.checked)}
                className="size-4 rounded accent-clinic cursor-pointer"
              />
              <span className="text-xs font-medium text-amber-950">
                I checked the list —{" "}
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

        {/* Optional Specialization & Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
          <div>
            <label
              htmlFor="quick-add-doctor-spec"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Specialization{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="quick-add-doctor-spec"
              type="text"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              placeholder="e.g., Gynecology, Medicine"
              disabled={isSubmitting}
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="quick-add-doctor-phone"
              className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1.5"
            >
              <Phone className="w-3 h-3 text-slate-400" />
              Phone{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="quick-add-doctor-phone"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="01XXXXXXXXX"
              disabled={isSubmitting}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <ModalFooter
        onCancel={onClose}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        isDisabled={!canSubmit}
        cancelText="Cancel"
        submitText="Add & Select Doctor"
        loadingText="Adding..."
        submitIcon={UserPlus}
        theme="blue"
      />
    </ModalShell>
  );
};

export default QuickAddDoctorModal;
