"use client";
import React from "react";
import {
  Edit,
  Stethoscope,
  Clock,
  FileText,
  Printer,
  Beaker,
  UserCheck,
  X,
} from "lucide-react";
import { InfertilityPatientData } from "../../../../types";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { ClinicalOverviewShell } from "@/components/ui/ClinicalOverviewShell";
import { ProfileCard } from "./components/ProfileCard";
import { MedicalDetails } from "./components/MedicalDetails";
import { HistorySection } from "./components/HistorySection";
import { HospitalDetails } from "./components/HospitalDetails";
import { InvestigationDetails } from "./components/InvestigationDetails";
import { useInfertilityActions } from "../../../../stores";
import { generateInfertilityReport } from "../../../../utils/generateReport";
import { useFetchInfertilityTests } from "../../../../hooks";
import { useAuth } from "@/app/AuthContext";
import { printErrorMessage } from "@/lib/printPreview";
import { useNotification } from "@/hooks/useNotification";
import type { InfertilityTestData } from "../../../../types";
import { formatBDT } from "@/lib/timezone";

interface PatientOverviewProps {
  isOpen: boolean;
  onClose: () => void;
  patient: InfertilityPatientData | null;
  onOrderInvestigation?: (patient: InfertilityPatientData) => void;
  onEditInvestigation?: (test: InfertilityTestData) => void;
  onSetAdmitted?: (patient: InfertilityPatientData) => void;
  isStatusUpdating?: boolean;
}

const PatientOverview: React.FC<PatientOverviewProps> = ({
  isOpen,
  onClose,
  patient,
  onOrderInvestigation,
  onEditInvestigation,
  onSetAdmitted,
  isStatusUpdating = false,
}) => {
  const { openEditModal } = useInfertilityActions();
  const { user } = useAuth();
  const { showNotification } = useNotification();

  // Fetch investigations for this patient
  const { data: testsData } = useFetchInfertilityTests({
    infertilityPatientId: patient?.id,
    limit: 100,
  });
  const patientTests = testsData?.data || [];

  if (!patient && !isOpen) return null;
  if (!patient) return null;

  const formatDateShort = (dateStr: string) => {
    return formatBDT(dateStr, "d MMM yyyy");
  };

  const formatDateWithTime = (dateStr: string | null) => {
    if (!dateStr) return { date: "N/A", time: "" };
    return {
      date: formatBDT(dateStr, "d MMM yyyy"),
      time: formatBDT(dateStr, "hh:mm a"),
    };
  };

  const handleEdit = () => {
    onClose();
    setTimeout(() => {
      openEditModal(patient);
    }, 100);
  };

  const handlePrint = () => {
    void generateInfertilityReport(patient, user?.fullName || "Staff").catch((error) => {
      showNotification(printErrorMessage(error), "error");
    });
  };

  const handleOrderInvestigation = () => {
    onClose();
    setTimeout(() => {
      onOrderInvestigation?.(patient);
    }, 100);
  };

  const handleSetAdmitted = () => {
    onSetAdmitted?.(patient);
  };

  const isAlreadyAdmitted = patient.status?.toLowerCase() === "admitted";

  return (
    <ClinicalOverviewShell
      isOpen={isOpen}
      onClose={onClose}
      label="Case Overview"
    >
      <ModalHeader
        icon={Stethoscope}
        iconColor="portal"
        title="Case Overview"
        subtitle="Comprehensive breakdown of HSI Center management details."
        onClose={onClose}
        extra={
          <div className="flex flex-col items-end gap-0.5 px-3 py-1.5 bg-white border border-slate-200 rounded-xl shadow-xs">
            <span className="text-2xs font-black text-slate-500 uppercase tracking-widest">
              Last Updated
            </span>
            <span className="text-xs font-black text-slate-700">
              {formatDateShort(patient.updatedAt)}
            </span>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 px-1.5 py-0.5 sm:px-2 sm:py-1 bg-clinic-soft border border-clinic-line rounded-md">
            <span className="text-2xs sm:text-2xs font-bold text-clinic-ink uppercase">
              Case ID
            </span>
            <span className="text-2xs sm:text-2xs font-bold text-clinic-ink font-mono">
              #{patient.caseNumber || `INF-${patient.id}`}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 bg-slate-50 border border-slate-100 rounded-md">
            <Clock className="w-2.5 h-2.5 text-slate-500" />
            <span className="text-2xs font-bold text-slate-500 uppercase">
              Created
            </span>
            <span className="text-2xs font-bold text-slate-600">
              {formatDateWithTime(patient.createdAt).date}
            </span>
            <span className="text-2xs font-medium text-slate-500">
              {formatDateWithTime(patient.createdAt).time}
            </span>
          </div>
        </div>
      </ModalHeader>

      {/* Main Content Area */}
      <div className="clinic-dialog-body flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6">
        <div className="space-y-4 pb-3 lg:space-y-6">
          {/* Top Section: Profile & Dashboard Overview */}
          <ProfileCard patient={patient} />

          {/* Grid Layout: Organized for Doctors */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            {/* Left/Main Column: Medical Stats & Qualitative History */}
            <div className="lg:col-span-8 flex flex-col gap-6 lg:gap-8">
              {/* Vitals & Metrics Section */}
              <MedicalDetails patient={patient} />

              {/* Patient History - Now more integrated */}
              <HistorySection
                medicalHistory={patient.medicalHistory}
                surgicalHistory={patient.surgicalHistory}
                menstrualHistory={patient.menstrualHistory}
                contraceptiveHistory={patient.contraceptiveHistory}
                chiefComplaint={patient.chiefComplaint}
                notes={patient.notes}
                lastUpdated={patient.updatedAt}
              />
            </div>

            {/* Right Column: Case Context & Referrals */}
            <div className="lg:col-span-4 flex flex-col gap-6 lg:gap-8">
              {/* Treatment & Medications Card */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex-1 flex flex-col">
                <div className="bg-fnh-navy px-6 py-4 flex items-center justify-between shrink-0">
                  <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Medication & Plan
                  </h4>
                </div>
                <div className="p-6 space-y-6 flex-1 flex flex-col">
                  <div className="space-y-3 flex-1 flex flex-col">
                    <span className="text-2xs font-bold text-slate-500 uppercase tracking-widest block">
                      Prescribed Medications
                    </span>
                    <div className="bg-amber-50/50 rounded-xl p-4 border border-amber-100/50 flex-1">
                      <p
                        className={`text-sm leading-relaxed ${
                          patient.medications
                            ? "text-amber-900 font-medium whitespace-pre-wrap"
                            : "text-slate-500 italic"
                        }`}
                      >
                        {patient.medications ||
                          "No active medications recorded."}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 flex-1 flex flex-col">
                    <span className="text-2xs font-bold text-slate-500 uppercase tracking-widest block">
                      Active Treatment Plan
                    </span>
                    <div className="bg-emerald-50/50 rounded-xl p-4 border border-emerald-100/50 flex-1">
                      <p
                        className={`text-sm leading-relaxed ${
                          patient.treatmentPlan
                            ? "text-emerald-900 font-medium whitespace-pre-wrap"
                            : "text-slate-500 italic"
                        }`}
                      >
                        {patient.treatmentPlan ||
                          "Initial diagnostic phase in progress."}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Hospital Context Context */}
              <HospitalDetails patient={patient} />

              {/* Investigations Ordered */}
              <InvestigationDetails
                tests={patientTests}
                onEditInvestigation={onEditInvestigation}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Custom Footer with Print Button */}
      <div className="clinic-modal-footer px-3 sm:px-4 md:px-6 py-2 sm:py-3 rounded-b-3xl">
        <div className="flex items-center justify-between gap-2">
          {/* Left Side - Print + Workflow Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              aria-label="Print case report"
              className="inline-flex items-center justify-center gap-2 p-2 sm:px-4 sm:py-2 bg-white border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50 transition-colors duration-200 text-xs sm:text-sm font-medium cursor-pointer shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Print Report</span>
            </button>
            <button
              type="button"
              onClick={handleOrderInvestigation}
              aria-label="Order investigation"
              className="inline-flex items-center justify-center gap-2 p-2 sm:px-4 sm:py-2 bg-clinic hover:bg-clinic-hover text-white rounded-lg transition-colors duration-200 text-xs sm:text-sm font-medium cursor-pointer"
            >
              <Beaker className="w-4 h-4" />
              <span className="hidden sm:inline">Order Investigation</span>
            </button>
            <button
              type="button"
              onClick={handleSetAdmitted}
              aria-label={isAlreadyAdmitted ? "Already admitted" : "Mark as admitted"}
              disabled={isAlreadyAdmitted || isStatusUpdating}
              className={`inline-flex items-center justify-center gap-2 p-2 sm:px-4 sm:py-2 rounded-lg transition-colors duration-200 text-xs sm:text-sm font-medium ${
                isAlreadyAdmitted
                  ? "bg-blue-100 text-blue-700 cursor-not-allowed"
                  : "bg-clinic hover:bg-clinic-hover text-white cursor-pointer"
              } ${isStatusUpdating ? "opacity-60" : ""}`}
            >
              <UserCheck className="w-4 h-4" />
              <span className="hidden sm:inline">
                {isAlreadyAdmitted ? "Admitted" : "Mark Admitted"}
              </span>
            </button>
          </div>

          {/* Right Side - Close & Edit */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-4 sm:py-2 border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50 transition-colors duration-200 text-xs sm:text-sm font-medium cursor-pointer"
            >
              <X className="w-4 h-4 sm:hidden" />
              <span className="hidden sm:inline">Close</span>
            </button>
            <button
              type="button"
              onClick={handleEdit}
              aria-label="Edit patient"
              className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-4 sm:py-2 bg-clinic hover:bg-clinic-hover text-white rounded-lg transition-colors duration-200 text-xs sm:text-sm font-medium cursor-pointer"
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
