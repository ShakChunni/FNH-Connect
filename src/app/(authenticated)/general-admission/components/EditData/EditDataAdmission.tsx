"use client";
import React, { useCallback, useMemo, useRef, useEffect } from "react";
import { Save, User, Activity, Wallet, Pill } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/app/AuthContext";
import {
  modalVariants,
  backdropVariants,
  preserveLockBodyScroll,
  preserveUnlockBodyScroll,
} from "@/components/ui/modal-animations";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { ClinicalSectionNav } from "@/components/ui/ClinicalFormPieces";
import { ModalFooter } from "@/components/ui/ModalFooter";
import {
  AdmissionPatientInformation,
  DepartmentSelection,
  AdmissionStatusSection,
  MedicineInformation,
  FinancialInformation,
} from "../form-section";
import {
  useAdmissionPatientData,
  useAdmissionDoctorData,
  useAdmissionInfo,
  useAdmissionFinancialData,
  useAdmissionAlreadyPaid,
  useAdmissionMedicineChargeItems,
  useAdmissionActions,
} from "../../stores";
import { useAdmissionScrollSpy } from "../../hooks";
import { useEditAdmissionData } from "../../hooks/useEditAdmissionData";
import { useNotification } from "@/hooks/useNotification";
import { useSavePrintPreview } from "@/hooks/useSavePrintPreview";
import { isAdminRole, isReceptionistRole } from "@/lib/roles";
import { AdmissionPatientData } from "../../types";
import { hasRequiredBangladeshDistrict } from "@/lib/bangladeshAddress";
import { getPaymentIssue } from "@/lib/paymentCollection";

interface EditDataProps {
  isOpen: boolean;
  onClose: () => void;
  patientData: AdmissionPatientData;
}

const SECTION_IDS = ["financial", "status", "medicines", "patient"];


const EditDataAdmission: React.FC<EditDataProps> = ({
  isOpen,
  onClose,
  patientData: initialPatientData,
}) => {
  const { user } = useAuth();
  const popupRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Store access (removed hospital)
  const patientData = useAdmissionPatientData();
  const doctorData = useAdmissionDoctorData();
  const admissionInfo = useAdmissionInfo();
  const financialData = useAdmissionFinancialData();
  const alreadyPaid = useAdmissionAlreadyPaid();
  const medicineChargeItems = useAdmissionMedicineChargeItems();
  const { initializeFormForEdit, resetForm, afterEditModalClosed } =
    useAdmissionActions();
  const canEditDoctorReassignment = Boolean(
    user?.role && (isAdminRole(user.role) || isReceptionistRole(user.role))
  );

  // Initialize form
  useEffect(() => {
    if (isOpen && initialPatientData) {
      initializeFormForEdit(initialPatientData);
    }
  }, [isOpen, initialPatientData, initializeFormForEdit]);

  // Custom Hooks
  const { activeSection, scrollToSection } = useAdmissionScrollSpy(
    SECTION_IDS,
    scrollContainerRef,
    isOpen
  );

  // Handle body scroll locking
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

  // Mutation with auto-print on success
  const { startPreview, dismissPreview, printSaved } = useSavePrintPreview("Admission invoice");
  const { editAdmission, isLoading: isSubmitting } = useEditAdmissionData({
    onError: dismissPreview,
    onSuccess: (savedAdmission) => {
      // Auto-print invoice after successful update
      const staffName = user?.fullName || "Staff";

      const invoiceData: AdmissionPatientData = {
        ...savedAdmission,
        createdByName:
          savedAdmission.createdByName || initialPatientData.createdByName,
        lastModifiedByName: staffName,
      };

      printSaved(async (preview) => {
        const { generateAdmissionInvoice } = await import("../../utils/generateReceipt");
        await generateAdmissionInvoice(invoiceData, staffName, preview);
      });

      onClose();
    },
  });

  // Validation (removed hospital)
  const { isFormValid, validationErrors } = useMemo(() => {
    const errors: string[] = [];

    if (!patientData.firstName.trim()) {
      errors.push("Patient name is required");
    }
    if (!patientData.guardianName?.trim()) {
      errors.push("Guardian name is required");
    }
    if (!hasRequiredBangladeshDistrict(patientData.address)) {
      errors.push("Patient district is required");
    }

    medicineChargeItems.forEach((item, index) => {
      if (item.medicineId === null) {
        errors.push(
          `Medicine row ${index + 1}: select a pharmacy medicine or remove the row`,
        );
      }
      if (
        initialPatientData.medicineBillingEnabled &&
        item.unitPrice <= 0
      ) {
        errors.push(
          `Medicine row ${index + 1}: sale price must be greater than 0`,
        );
      }
      if (
        item.currentStock !== undefined &&
        item.quantity > item.currentStock
      ) {
        errors.push(
          `Medicine row ${index + 1}: quantity exceeds available stock`,
        );
      }
    });

    return {
      isFormValid: errors.length === 0,
      validationErrors: errors,
    };
  }, [
    patientData.firstName,
    patientData.guardianName,
    patientData.address,
    medicineChargeItems,
    initialPatientData.medicineBillingEnabled,
  ]);

  const { showNotification } = useNotification();

  // Handlers
  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    onClose();
  }, [isSubmitting, onClose]);

  const handleSubmit = useCallback(() => {
    if (isSubmitting) return;

    if (!isFormValid) {
      const errorMessage =
        validationErrors.length === 1
          ? validationErrors[0]
          : `Please fix the following: ${validationErrors.join(", ")}`;
      showNotification(errorMessage, "error");
      return;
    }

    // Check if room is required
    if (financialData.seatRent > 0 && !admissionInfo.seatNumber) {
      showNotification(
        "Please enter room/seat number when charging seat rent",
        "error"
      );
      return;
    }

    if (canEditDoctorReassignment && !doctorData.id) {
      showNotification("Please select a doctor", "error");
      return;
    }

    if (admissionInfo.status !== "Canceled") {
      const paymentIssue = getPaymentIssue({
        grandTotal: financialData.grandTotal,
        paidAmount: financialData.paidAmount,
        alreadyPaid,
        minimumPaid: financialData.admissionFee,
      });
      if (paymentIssue) {
        showNotification(paymentIssue, "error");
        scrollToSection("financial");
        return;
      }
    }

    startPreview();
    editAdmission({
      id: initialPatientData.id,
      patient: {
        id: initialPatientData.patientId,
        firstName: patientData.firstName,
        lastName: patientData.lastName,
        fullName: `${patientData.firstName} ${
          patientData.lastName || ""
        }`.trim(),
        gender: patientData.gender,
        age: patientData.age,
        dateOfBirth: patientData.dateOfBirth,
        address: patientData.address,
        phoneNumber: patientData.phoneNumber,
        email: patientData.email,
        bloodGroup: patientData.bloodGroup,
        guardianName: patientData.guardianName,
        guardianPhone: patientData.guardianPhone,
      },
      status: admissionInfo.status,
      seatNumber: admissionInfo.seatNumber,
      ward: admissionInfo.ward,
      diagnosis: admissionInfo.diagnosis,
      treatment: admissionInfo.treatment,
      otType: admissionInfo.otType,
      remarks: admissionInfo.remarks,
      serviceCharge: financialData.serviceCharge,
      seatRent: financialData.seatRent,
      otCharge: financialData.otCharge,
      doctorCharge: financialData.doctorCharge,
      surgeonCharge: financialData.surgeonCharge,
      anesthesiaFee: financialData.anesthesiaFee,
      assistantDoctorFee: financialData.assistantDoctorFee,
      ...(initialPatientData.medicineBillingEnabled
        ? { medicineCharge: financialData.medicineCharge }
        : {}),
      otherCharges: financialData.otherCharges,
      discountType: financialData.discountType,
      discountValue: financialData.discountValue,
      discountAmount: financialData.discountAmount,
      paidAmount: financialData.paidAmount,
      expectedPaidAmount: alreadyPaid ?? undefined,
      chiefComplaint: admissionInfo.chiefComplaint,
      isDischarged: admissionInfo.status === "Discharged",
      medicineChargeItems:
        medicineChargeItems.length > 0 ? medicineChargeItems : [],
      ...(canEditDoctorReassignment && doctorData.id
        ? { doctorId: doctorData.id }
        : {}),
    });
  }, [
    isFormValid,
    isSubmitting,
    admissionInfo,
    financialData,
    alreadyPaid,
    scrollToSection,
    medicineChargeItems,
    editAdmission,
    startPreview,
    initialPatientData.id,
    initialPatientData.patientId,
    initialPatientData.medicineBillingEnabled,
    patientData,
    canEditDoctorReassignment,
    doctorData.id,
    doctorData.fullName,
    showNotification,
    validationErrors,
  ]);

  // Keyboard handling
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

  const sections = [
    {
      id: "financial",
      label: "Bill & payment",
      icon: Wallet,
      color: "green",
    },
    {
      id: "status",
      label: "Status & room",
      icon: Activity,
      color: "amber",
    },
    {
      id: "medicines",
      label: "Medicines",
      icon: Pill,
      color: "emerald",
    },
    {
      id: "patient",
      label: "Patient details",
      icon: User,
      color: "indigo",
    },
  ];

  return (
    <AnimatePresence mode="wait" onExitComplete={() => afterEditModalClosed()}>
      {isOpen && (
        <motion.div
          className="fixed inset-0 bg-slate-950/50 flex items-center justify-center z-100000"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          <motion.div
            ref={popupRef}
            role="dialog"
            aria-modal="true"
            aria-label="Edit Admission"
            className="clinic-dialog flex h-[min(94dvh,58rem)] w-[calc(100%-1rem)] min-w-0 flex-col rounded-2xl bg-white sm:rounded-2xl max-w-6xl"
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <ModalHeader
              icon={Activity}
              iconColor="portal"
              title={`Edit Admission: ${initialPatientData.admissionNumber}`}
              subtitle={`Patient: ${initialPatientData.patientFullName} | Department: ${initialPatientData.departmentName}`}
              onClose={handleClose}
              isDisabled={isSubmitting}
            >
              <ClinicalSectionNav sections={sections} current={activeSection} onSelect={scrollToSection} />
            </ModalHeader>

            <div
              ref={scrollContainerRef}
              className="clinic-dialog-body flex-1 overflow-y-auto p-3 sm:p-5 md:p-6"
            >
              <div className="space-y-3 sm:space-y-5">
                <div id="financial" className="clinic-form-group">
                  <FinancialInformation
                    medicineBillingEnabled={
                      initialPatientData.medicineBillingEnabled
                    }
                  />
                </div>
                <div id="status" className="clinic-form-group">
                  <AdmissionStatusSection />
                </div>
                <div id="medicines" className="clinic-form-group">
                  <MedicineInformation
                    medicineBillingEnabled={
                      initialPatientData.medicineBillingEnabled
                    }
                  />
                </div>
                <div id="patient" className="space-y-3 sm:space-y-5">
                  <div className="clinic-form-group">
                    <AdmissionPatientInformation />
                  </div>
                  <div className="clinic-form-group">
                    <DepartmentSelection
                      readonly
                      allowEditComplaint
                      allowDoctorEdit={canEditDoctorReassignment}
                    />
                  </div>
                </div>
              </div>
            </div>

            <ModalFooter
              onCancel={handleClose}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              isDisabled={false}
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

export default EditDataAdmission;
