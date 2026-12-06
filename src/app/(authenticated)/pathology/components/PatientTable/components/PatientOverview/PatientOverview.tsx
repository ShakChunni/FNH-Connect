"use client";
import React from "react";
import { Edit, Activity, Clock, Printer, X } from "lucide-react";
import { PathologyPatientData } from "../../../../types";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { ClinicalOverviewShell } from "@/components/ui/ClinicalOverviewShell";
import { ProfileCard } from "./components/ProfileCard";
import { FinancialOverview } from "./components/FinancialOverview";
import { TestDetails } from "./components/TestDetails";
import { ClinicalRemarks } from "./components/ClinicalRemarks";
import { usePathologyActions } from "../../../../stores";
import { generatePathologyReceipt } from "../../../../utils/generateReceipt";
import { useAuth } from "@/app/AuthContext";
import { printErrorMessage } from "@/lib/printPreview";
import { useNotification } from "@/hooks/useNotification";
import { formatBDT } from "@/lib/timezone";
import { TONE_BADGE } from "@/lib/statusStyles";
import MoveToHsi from "../../MoveToHsi";

interface PatientOverviewProps {
  isOpen: boolean;
  onClose: () => void;
  patient: PathologyPatientData | null;
}

const PatientOverview: React.FC<PatientOverviewProps> = ({
  isOpen,
  onClose,
  patient,
}) => {
  const { openEditModal } = usePathologyActions();
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const [transferBusy, setTransferBusy] = React.useState(false);
  const [transferredId, setTransferredId] = React.useState<number | null>(null);
  const closeOverview = () => { if (!transferBusy) onClose(); };

  if (!patient && !isOpen) return null;
  if (!patient) return null;
  const archived = transferredId === patient.id;

  const formatDateWithTime = (dateStr: string) => {
    return {
      date: formatBDT(dateStr, "d MMM yyyy"),
      time: formatBDT(dateStr, "hh:mm a"),
    };
  };

  const formatCompactMetadataDateTime = (dateStr: string) => {
    return formatBDT(dateStr, "dd MMM, hh:mm a");
  };

  const handleEdit = () => {
    onClose();
    setTimeout(() => {
      openEditModal(patient);
    }, 100);
  };

  const handlePrint = () => {
    void generatePathologyReceipt(patient, user?.fullName || "Staff").catch((error) => {
      showNotification(printErrorMessage(error), "error");
    });
  };

  return (
    <ClinicalOverviewShell
      isOpen={isOpen}
      onClose={closeOverview}
      label="Pathology Overview"
    >
      <ModalHeader
        icon={Activity}
        iconColor="portal"
        title="Pathology Overview"
        subtitle="Complete test details and financial breakdown."
        onClose={closeOverview}
        isDisabled={transferBusy}
        extra={
          <div className="flex flex-col items-end gap-0.5 px-3 py-1.5 bg-white border border-slate-200 rounded-xl shadow-xs">
            <span className="text-2xs font-black text-slate-500 uppercase tracking-widest">
              Last Updated
            </span>
            <span className="text-xs font-black text-slate-700">
              {formatCompactMetadataDateTime(patient.updatedAt)}
            </span>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 px-1.5 py-0.5 sm:px-2 sm:py-1 bg-teal-50 border border-teal-100 rounded-md">
            <span className="text-2xs sm:text-2xs font-bold text-teal-700 uppercase">
              Test No
            </span>
            <span className="text-2xs sm:text-2xs font-bold text-teal-700 font-mono">
              {patient.testNumber}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 bg-slate-50 border border-slate-100 rounded-md">
            <Clock className="w-2.5 h-2.5 text-slate-500" />
            <span className="text-2xs font-bold text-slate-500 uppercase">
              Test Date
            </span>
            <span className="text-2xs font-bold text-slate-600">
              {formatDateWithTime(patient.testDate).date}
            </span>
            <span className="text-2xs font-medium text-slate-500">
              {formatDateWithTime(patient.testDate).time}
            </span>
          </div>
          <div
            className={`flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md ring-1 ring-inset text-2xs font-bold uppercase ${
              TONE_BADGE[patient.isCompleted ? "success" : "warning"]
            }`}
          >
            {patient.isCompleted ? "Done" : "Pending"}
          </div>
          <div className="hidden lg:flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 sm:py-1 bg-emerald-50 border border-emerald-100 rounded-md min-w-0">
            <span className="text-2xs sm:text-2xs font-bold text-emerald-700 uppercase shrink-0">
              Added
            </span>
            <span className="text-2xs sm:text-2xs font-semibold text-emerald-700 truncate max-w-[170px]">
              {patient.createdByName || "Unknown"}
            </span>
            <span className="text-2xs sm:text-2xs text-emerald-700 truncate max-w-[140px]">
              • {formatCompactMetadataDateTime(patient.createdAt)}
            </span>
          </div>
          <div className="hidden lg:flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 sm:py-1 bg-clinic-soft border border-clinic-line rounded-md min-w-0">
            <span className="text-2xs sm:text-2xs font-bold text-clinic-ink uppercase shrink-0">
              Edited
            </span>
            <span className="text-2xs sm:text-2xs font-semibold text-clinic-ink truncate max-w-[170px]">
              {patient.lastModifiedByName || "Unknown"}
            </span>
            <span className="text-2xs sm:text-2xs text-indigo-600 truncate max-w-[140px]">
              • {formatCompactMetadataDateTime(patient.updatedAt)}
            </span>
          </div>
        </div>
      </ModalHeader>

      {/* Main Content Area */}
      <div className="clinic-dialog-body flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6">
        <div className="space-y-4 pb-3 lg:space-y-6">
          {/* Profile Section */}
          <ProfileCard patient={patient} />

          {/* Grid Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            {/* Left Column: Financial & Investigations */}
            <div className="lg:col-span-8 flex flex-col gap-6 lg:gap-8">
              <FinancialOverview patient={patient} />
              <TestDetails variant="investigations" patient={patient} />
            </div>

            {/* Right Column: Metadata & Remarks */}
            <div className="lg:col-span-4 flex flex-col gap-6 lg:gap-8">
              <TestDetails variant="info" patient={patient} />
              <ClinicalRemarks remarks={patient.remarks} />
            </div>
          </div>
          <MoveToHsi key={patient.id} id={patient.id} onBusyChange={setTransferBusy} onTransferred={() => setTransferredId(patient.id)} />
        </div>
      </div>

      {/* Custom Footer with Print Button */}
      <div className="clinic-modal-footer px-3 sm:px-4 md:px-6 py-2 sm:py-3 rounded-b-3xl">
        <div className="flex items-center justify-between gap-2">
          {/* Left Side - Print Button */}
          <button
            type="button"
            onClick={handlePrint}
            disabled={transferBusy || archived}
            aria-label="Print receipt"
            className="inline-flex h-9 items-center justify-center gap-2 px-3 sm:px-4 border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-xs sm:text-sm font-medium cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">Print Receipt</span>
          </button>

          {/* Right Side - Close & Edit */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeOverview}
              disabled={transferBusy}
              aria-label="Close"
              className="inline-flex h-9 items-center justify-center gap-1.5 px-3 sm:px-4 border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-xs sm:text-sm font-medium cursor-pointer"
            >
              <X className="w-4 h-4 sm:hidden" />
              <span className="hidden sm:inline">Close</span>
            </button>
            <button
              type="button"
              onClick={handleEdit}
              disabled={transferBusy || archived}
              aria-label="Edit patient"
              className="inline-flex h-9 items-center justify-center gap-1.5 px-3 sm:px-4 bg-clinic hover:bg-clinic-hover text-white rounded-lg transition-colors text-xs sm:text-sm font-medium cursor-pointer"
            >
              <Edit className="w-4 h-4" />
              <span className="hidden sm:inline">Edit</span>
            </button>
          </div>
        </div>
      </div>
    </ClinicalOverviewShell>
  );
};

export default PatientOverview;
