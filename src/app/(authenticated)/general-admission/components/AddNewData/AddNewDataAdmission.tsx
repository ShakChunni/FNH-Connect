"use client";
import React, { useCallback, useMemo, useRef, useEffect } from "react";
import {
  Save,
  User,
  Stethoscope,
  Activity,
  Wallet,
  Pill,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  modalVariants,
  backdropVariants,
  preserveLockBodyScroll,
  preserveUnlockBodyScroll,
} from "@/components/ui/modal-animations";
import { ModalHeader } from "@/components/ui/ModalHeader";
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
  useAdmissionDepartmentData,
  useAdmissionDoctorData,
  useAdmissionInfo,
  useAdmissionFinancialData,
  useAdmissionValidationStatus,
  useAdmissionMedicineChargeItems,
  useAdmissionActions,
} from "../../stores";
import { useAdmissionScrollSpy } from "../../hooks";
import { useAddAdmissionData } from "../../hooks/useAddAdmissionData";
import { useNotification } from "@/hooks/useNotification";
import { useSavePrintPreview } from "@/hooks/useSavePrintPreview";
import { useAuth } from "@/app/AuthContext";
import { hasRequiredBangladeshDistrict } from "@/lib/bangladeshAddress";
import { DEFAULT_ADMISSION_MEDICINE_BILLING_ENABLED } from "@/lib/admissionMedicineBilling";

interface AddNewDataProps {
  isOpen: boolean;
  onClose: () => void;
}

const SECTION_IDS = [
  "patient",
  "department",
  "status",
  "medicines",
  "financial",
];

const getTabColors = (color: string, isActive: boolean) => {
  const colors: Record<string, { active: string; inactive: string }> = {
    indigo: {
      active: "bg-indigo-600 text-white",
      inactive:"bg-indigo-100 text-indigo-700 hover:bg-indigo-200",
    },
    purple: {
      active: "bg-purple-600 text-white",
      inactive:"bg-purple-100 text-purple-700 hover:bg-purple-200",
    },
    amber: {
      active: "bg-amber-700 text-white",
      inactive: "bg-amber-100 text-amber-700 hover:bg-amber-200",
    },
    green: {
      active: "bg-green-600 text-white",
      inactive:"bg-green-100 text-green-700 hover:bg-green-200",
    },
    emerald: {
      active: "bg-emerald-600 text-white",
      inactive:"bg-emerald-100 text-emerald-700 hover:bg-emerald-200",
    },
  };
  return isActive ? colors[color]?.active : colors[color]?.inactive;
};

const AddNewDataAdmission: React.FC<AddNewDataProps> = ({
  isOpen,
  onClose,
}) => {
  const { user } = useAuth();
  const popupRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const patientData = useAdmissionPatientData();
  const departmentData = useAdmissionDepartmentData();
  const doctorData = useAdmissionDoctorData();
  const validationStatus = useAdmissionValidationStatus();
  const admissionInfo = useAdmissionInfo();
  const financialData = useAdmissionFinancialData();
  const medicineChargeItems = useAdmissionMedicineChargeItems();
  const { resetForm, afterAddModalClosed } = useAdmissionActions();

  const { activeSection, scrollToSection } = useAdmissionScrollSpy(
    SECTION_IDS,
    scrollContainerRef,
    isOpen
  );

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

  const { startPreview, dismissPreview, printSaved } = useSavePrintPreview("Admission receipt");
  const { addAdmission, isLoading: isSubmitting } = useAddAdmissionData({
    onError: dismissPreview,
    onSuccess: (data) => {
      const staffName = user?.fullName || "Staff";
      printSaved(async (preview) => {
        const { generateAdmissionReceipt } = await import("../../utils/generateReceipt");
        await generateAdmissionReceipt({
          ...data,
          createdByName: data.createdByName || staffName,
        }, staffName, preview);
      });
      onClose();
    },
  });

  const { isFormValid, validationErrors } = useMemo(() => {
    const errors: string[] = [];

    if (!patientData.firstName.trim()) {
      errors.push("Patient first name is required");
    }
    if (!patientData.gender.trim()) {
      errors.push("Patient gender is required");
    }
    if (!patientData.phoneNumber.trim()) {
      errors.push("Patient phone number is required");
    }
    if (!patientData.dateOfBirth) {
      errors.push("Patient date of birth is required");
    }
    if (!hasRequiredBangladeshDistrict(patientData.address)) {
      errors.push("Patient district is required");
    }
    if (!patientData.guardianName?.trim()) {
      errors.push("Guardian name is required");
    }
    if (!departmentData.id) {
      errors.push("Department is required");
    }
    if (!doctorData.id) {
      errors.push("Doctor is required");
    }
    if (!validationStatus.phone) {
      errors.push("Invalid phone number");
    }
    if (!validationStatus.email) {
      errors.push("Invalid email address");
    }
    if (financialData.seatRent > 0 && !admissionInfo.seatNumber) {
      errors.push("Please enter room/seat number when charging seat rent");
    }

    medicineChargeItems.forEach((item, index) => {
      if (item.medicineId === null) {
        errors.push(
          `Medicine row ${index + 1}: select a pharmacy medicine or remove the row`,
        );
      }
      if (DEFAULT_ADMISSION_MEDICINE_BILLING_ENABLED && item.unitPrice <= 0) {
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
    patientData.gender,
    patientData.phoneNumber,
    patientData.dateOfBirth,
    patientData.address,
    patientData.guardianName,
    departmentData.id,
    doctorData.id,
    validationStatus,
    financialData.seatRent,
    admissionInfo.seatNumber,
    medicineChargeItems,
    DEFAULT_ADMISSION_MEDICINE_BILLING_ENABLED,
  ]);

  const { showNotification } = useNotification();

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

    startPreview();
    addAdmission({
      hospital: {
        id: 1,
        name: "FNH Hospital",
        address: "",
        phoneNumber: "",
        email: "",
        website: "",
        type: "",
      },
      patient: {
        id: patientData.id,
        firstName: patientData.firstName,
        lastName: patientData.lastName,
        fullName: patientData.fullName,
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
      departmentId: departmentData.id!,
      doctorId: doctorData.id!,
      chiefComplaint: admissionInfo.chiefComplaint,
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
      // medicineCharge is intentionally NOT sent: the server derives it
      // from the Admission.medicineBillingEnabled flag and the
      // AdmissionMedicineCharge rows.
      otherCharges: financialData.otherCharges,
      discountType: financialData.discountType,
      discountValue: financialData.discountValue,
      discountAmount: financialData.discountAmount,
      paidAmount: financialData.paidAmount,
      medicineChargeItems:
        medicineChargeItems.length > 0 ? medicineChargeItems : undefined,
    });
  }, [
    isFormValid,
    isSubmitting,
    patientData,
    departmentData,
    doctorData,
    addAdmission,
    startPreview,
    admissionInfo,
    financialData,
    medicineChargeItems,
    validationErrors,
    showNotification,
  ]);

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
      id: "patient",
      label: "Patient Information",
      icon: User,
      color: "indigo",
    },
    {
      id: "department",
      label: "Department & Doctor",
      icon: Stethoscope,
      color: "purple",
    },
    {
      id: "status",
      label: "Status",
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
      id: "financial",
      label: "Financial",
      icon: Wallet,
      color: "green",
    },
  ];

  return (
    <AnimatePresence mode="wait" onExitComplete={() => afterAddModalClosed()}>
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
            className="bg-white rounded-3xl shadow-lg w-full max-w-[95%] sm:max-w-[90%] md:max-w-[80%] lg:max-w-[75%] xl:max-w-[75%] h-[95%] sm:h-[90%] flex flex-col"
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
              iconColor="green"
              title="New Patient Admission"
              subtitle="Enter patient and admission details"
              onClose={handleClose}
              isDisabled={isSubmitting}
            >
              <div className="flex flex-wrap gap-2 sm:gap-4">
                {sections.map((section) => {
                  const Icon = section.icon;
                  const isActive = activeSection === section.id;
                  return (
                    <button
                      key={section.id}
                      onClick={() => scrollToSection(section.id)}
                      className={`flex min-h-9 items-center gap-1 sm:gap-2 px-2 sm:px-3 md:px-4 py-2 sm:py-2.5 md:py-3 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-sm cursor-pointer ${getTabColors(
                        section.color,
                        isActive
                      )}`}
                    >
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 md:w-[18px] md:h-[18px] shrink-0" />
                      <span className="hidden sm:inline whitespace-nowrap">
                        {section.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </ModalHeader>

            <div
              ref={scrollContainerRef}
              className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6"
            >
              <div className="space-y-6 sm:space-y-8 md:space-y-10">
                <div id="patient">
                  <AdmissionPatientInformation showAdmissionDetails={true} />
                </div>
                <div id="department">
                  <DepartmentSelection hideWardRoom={true} />
                </div>
                <div id="status">
                  <AdmissionStatusSection />
                </div>
                <div id="medicines">
                  <MedicineInformation
                    medicineBillingEnabled={
                      DEFAULT_ADMISSION_MEDICINE_BILLING_ENABLED
                    }
                  />
                </div>
                <div id="financial">
                  <FinancialInformation
                    medicineBillingEnabled={
                      DEFAULT_ADMISSION_MEDICINE_BILLING_ENABLED
                    }
                  />
                </div>
              </div>
            </div>

            <ModalFooter
              onCancel={handleClose}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              isDisabled={false}
              cancelText="Cancel"
              submitText="Admit Patient"
              loadingText="Admitting..."
              submitIcon={Save}
              theme="green"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AddNewDataAdmission;
