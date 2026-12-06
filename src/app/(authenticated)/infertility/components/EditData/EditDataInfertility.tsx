"use client";
import React, { useCallback, useMemo, useRef, useEffect } from "react";
import { Beaker, Save, User, Stethoscope } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useEditInfertilityData } from "../../hooks/useEditInfertilityData";
import {
  modalVariants,
  backdropVariants,
  preserveLockBodyScroll,
  preserveUnlockBodyScroll,
} from "@/components/ui/modal-animations";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { ClinicalSectionNav } from "@/components/ui/ClinicalFormPieces";
import { ModalFooter } from "@/components/ui/ModalFooter";
import PatientInformation from "../form-sections/PatientInformation/PatientInformation";
import MedicalInformation from "../form-sections/MedicalInformation/MedicalInformation";
import {
  useInfertilityHospitalData,
  useInfertilityPatientData,
  useInfertilitySpouseData,
  useInfertilityMedicalInfo,
  useInfertilityValidationStatus,
  useInfertilityActions,
} from "../../stores";
import { InfertilityPatientData } from "../../types";
import { useInfertilityBMI } from "../../hooks/useInfertilityBMI";
import { useInfertilityScrollSpy } from "../../hooks/useInfertilityScrollSpy";
import { transformInfertilityDataForApi } from "../../utils/formTransformers";
import { useNotification } from "@/hooks/useNotification";
import { hasRequiredBangladeshDistrict } from "@/lib/bangladeshAddress";

interface EditDataProps {
  isOpen: boolean;
  onClose: () => void;
  patientData: InfertilityPatientData;
  onOpenInvestigation?: (patient: InfertilityPatientData) => void;
}

// Hospital is auto-filled as Feroza Nursing Home, only patient and medical sections are user-editable
const SECTION_IDS = ["patient", "medical"];

const EditDataInfertility: React.FC<EditDataProps> = ({
  isOpen,
  onClose,
  patientData: initialPatientData,
  onOpenInvestigation,
}) => {
  const { showNotification } = useNotification();
  const popupRef = useRef<HTMLDivElement>(null);

  // Store access
  const hospitalData = useInfertilityHospitalData();
  const patientData = useInfertilityPatientData();
  const spouseData = useInfertilitySpouseData();
  const medicalInfo = useInfertilityMedicalInfo();
  const validationStatus = useInfertilityValidationStatus();
  const { initializeFormForEdit, resetFormState } = useInfertilityActions();

  // Initialize form
  useEffect(() => {
    if (isOpen && initialPatientData) {
      initializeFormForEdit(initialPatientData);
    }
  }, [isOpen, initialPatientData, initializeFormForEdit]);

  // Custom Hooks
  useInfertilityBMI();
  const { activeSection, scrollToSection } = useInfertilityScrollSpy(
    SECTION_IDS,
    isOpen
  );

  // Mutation
  const { editPatient, isLoading: isSubmitting } = useEditInfertilityData({
    onSuccess: () => {
      onClose();
    },
  });

  // Validation - hospital is auto-filled, so only validate patient and medical data
  const isFormValid = useMemo(() => {
    return (
      patientData.firstName.trim() !== "" &&
      hasRequiredBangladeshDistrict(patientData.address) &&
      validationStatus.phone &&
      validationStatus.email
    );
  }, [patientData.firstName, patientData.address, validationStatus]);

  // Handlers
  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    onClose();
  }, [isSubmitting, onClose]);

  const handleSubmit = useCallback(() => {
    if (isSubmitting) return;

    if (!hasRequiredBangladeshDistrict(patientData.address)) {
      showNotification("Patient district is required", "error");
      return;
    }

    if (!isFormValid) return;

    const payload = transformInfertilityDataForApi(
      hospitalData,
      patientData,
      spouseData,
      medicalInfo
    );

    // Destructure to separate the optional id from the rest of the payload
    const { id: _unusedId, ...payloadWithoutId } = payload;

    // Add the infertility record ID for the edit operation
    editPatient({
      id: initialPatientData.id,
      ...payloadWithoutId,
    });
  }, [
    isFormValid,
    isSubmitting,
    hospitalData,
    patientData,
    spouseData,
    medicalInfo,
    editPatient,
    initialPatientData.id,
    showNotification,
  ]);

  const handleOpenInvestigation = useCallback(() => {
    if (isSubmitting) return;
    onOpenInvestigation?.(initialPatientData);
  }, [initialPatientData, isSubmitting, onOpenInvestigation]);

  // Body scroll lock + keyboard handling
  useEffect(() => {
    if (isOpen) {
      preserveLockBodyScroll();
    } else {
      preserveUnlockBodyScroll();
    }
    return () => {
      preserveUnlockBodyScroll();
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleClose]);

  // Hospital is auto-filled as Feroza Nursing Home, only show patient and medical tabs
  const sections = [
    {
      id: "patient",
      label: "Patient Information",
      icon: User,
      color: "indigo",
    },
    {
      id: "medical",
      label: "Medical Information",
      icon: Stethoscope,
      color: "purple",
    },
  ];

  return (
    <AnimatePresence mode="wait" onExitComplete={() => resetFormState()}>
      {isOpen && (
        <motion.div
          className="fixed inset-0 bg-slate-950/50 flex items-center justify-center z-100000"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          style={{
            isolation: "isolate",
            willChange: "opacity",
            backfaceVisibility: "hidden",
            perspective: 1000,
          }}
        >
          <motion.div
            ref={popupRef}
            role="dialog"
            aria-modal="true"
            aria-label="Edit HSI Patient"
            className="clinic-dialog flex h-[min(94dvh,58rem)] w-[calc(100%-1rem)] min-w-0 flex-col rounded-2xl bg-white sm:rounded-3xl max-w-6xl"
            onClick={(e) => e.stopPropagation()}
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{
              willChange: "transform, opacity",
              backfaceVisibility: "hidden",
              transformStyle: "preserve-3d",
            }}
          >
            <ModalHeader
              icon={Stethoscope}
              iconColor="portal"
              title="Edit Patient"
              subtitle="Update patient information and medical details."
              onClose={handleClose}
              isDisabled={isSubmitting}
            >
              <ClinicalSectionNav
                sections={sections}
                current={activeSection}
                onSelect={scrollToSection}
                action={
                  <button
                    type="button"
                    onClick={handleOpenInvestigation}
                    disabled={isSubmitting || !onOpenInvestigation}
                    className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-clinic-line bg-white px-2.5 text-xs font-semibold text-clinic-ink hover:bg-clinic-soft disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:text-sm"
                    title="Open investigations for this patient"
                  >
                    <Beaker aria-hidden className="size-4 shrink-0" />
                    <span className="whitespace-nowrap">
                      Investigation
                    </span>
                  </button>
                }
              />
            </ModalHeader>

            <div className="clinic-dialog-body flex-1 overflow-y-auto p-3 sm:p-5 md:p-6">
              <div className="space-y-3 sm:space-y-5">
                {/* Hospital is auto-filled as Feroza Nursing Home */}
                <div id="patient" className="clinic-form-group">
                  <PatientInformation />
                </div>
                <div id="medical" className="clinic-form-group">
                  <MedicalInformation />
                </div>
              </div>
            </div>

            <ModalFooter
              onCancel={handleClose}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              isDisabled={!isFormValid}
              cancelText="Cancel"
              submitText="Save Changes"
              loadingText="Saving..."
              submitIcon={Save}
              theme="portal"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default EditDataInfertility;
