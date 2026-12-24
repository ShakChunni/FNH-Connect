/**
 * Form Data Store for Pathology Module
 * Manages hospital, patient, guardian, and pathology information for Add/Edit modals
 */

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";
import type {
  HospitalData,
  PatientData,
  GuardianInfo,
  PathologyInfo,
  ValidationStatus,
  PathologyPatientData,
} from "../types";
import { parseDateOfBirth } from "@/lib/dateOfBirth";
import { roundMoney } from "@/lib/paymentCollection";

// ═══════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═══════════════════════════════════════════════════════════════

interface FormState {
  hospitalData: HospitalData;
  patientData: PatientData;
  guardianData: GuardianInfo;
  pathologyInfo: PathologyInfo;
  /** Total paid when the saved test was opened; null for a new test. */
  alreadyPaid: number | null;
  validationStatus: ValidationStatus;
}

interface FormActions {
  // Hospital actions
  setHospitalData: (data: HospitalData) => void;
  updateHospitalField: (
    field: keyof HospitalData,
    value: string | number | null,
  ) => void;

  // Patient actions
  setPatientData: (data: PatientData) => void;
  updatePatientField: (
    field: keyof PatientData,
    value: string | number | Date | null,
  ) => void;

  // Guardian actions
  setGuardianData: (data: GuardianInfo) => void;
  updateGuardianField: (
    field: keyof GuardianInfo,
    value: string | number | Date | null,
  ) => void;

  // Pathology info actions
  setPathologyInfo: (data: PathologyInfo) => void;
  updatePathologyInfo: (
    field: keyof PathologyInfo,
    value: string | number | boolean | string[] | Date | null,
  ) => void;

  // Validation actions
  setValidationStatus: (status: ValidationStatus) => void;
  updateValidation: (field: keyof ValidationStatus, value: boolean) => void;

  // Form management
  resetForm: () => void;
  initializeFormForEdit: (patient: PathologyPatientData) => void;

  // Smart actions for financial calculations
  setTestCharge: (charge: number) => void;
  setDiscount: (type: "percentage" | "value", value: number | null) => void;
  setPaidAmount: (amount: number) => void;
}

// ═══════════════════════════════════════════════════════════════
// INITIAL STATE
// ═══════════════════════════════════════════════════════════════

const initialFormState: FormState = {
  hospitalData: {
    id: null,
    name: "",
    address: "",
    phoneNumber: "",
    email: "",
    website: "",
    type: "",
  },
  patientData: {
    id: null,
    firstName: "",
    lastName: "",
    fullName: "",
    gender: "",
    age: null,
    dateOfBirth: null,
    guardianName: "",
    address: "",
    phoneNumber: "",
    email: "",
    bloodGroup: "",
  },
  guardianData: {
    name: "",
    age: null,
    dateOfBirth: null,
    gender: "",
  },
  pathologyInfo: {
    selectedTests: [],
    testCharge: 0,
    discountType: "percentage",
    discountValue: null,
    discountAmount: null,
    grandTotal: 0,
    paidAmount: 0, // Tracks total paid via shifts
    dueAmount: 0,
    testDate: "",
    testCategory: "",
    remarks: "",
    isCompleted: false,
    orderedById: null,
    doneById: null,
  },
  alreadyPaid: null,
  validationStatus: {
    phone: true,
    email: true,
  },
};

// ═══════════════════════════════════════════════════════════════
// STORE CREATION
// ═══════════════════════════════════════════════════════════════

export const usePathologyFormStore = create<FormState & FormActions>()(
  devtools(
    (set) => ({
      ...initialFormState,

      // Hospital actions
      setHospitalData: (data) => set({ hospitalData: data }),

      updateHospitalField: (field, value) =>
        set((state) => ({
          hospitalData: { ...state.hospitalData, [field]: value },
        })),

      // Patient actions
      setPatientData: (data) => set({ patientData: data }),

      updatePatientField: (field, value) =>
        set((state) => ({
          patientData: { ...state.patientData, [field]: value },
        })),

      // Guardian actions
      setGuardianData: (data) => set({ guardianData: data }),

      updateGuardianField: (field, value) =>
        set((state) => ({
          guardianData: { ...state.guardianData, [field]: value },
        })),

      // Pathology info actions
      setPathologyInfo: (data) => set({ pathologyInfo: data }),

      updatePathologyInfo: (field, value) =>
        set((state) => ({
          pathologyInfo: { ...state.pathologyInfo, [field]: value },
        })),

      // Validation actions
      setValidationStatus: (status) => set({ validationStatus: status }),

      updateValidation: (field, value) =>
        set((state) => ({
          validationStatus: { ...state.validationStatus, [field]: value },
        })),

      // Form management
      resetForm: () => set(initialFormState),

      initializeFormForEdit: (patient) => {
        // Parse test results JSON to extract selected tests
        let selectedTests: string[] = [];
        try {
          if (patient.testResults && typeof patient.testResults === "object") {
            selectedTests = patient.testResults.tests || [];
          }
        } catch (e) {
          console.error("Error parsing test results:", e);
        }

        set({
          hospitalData: {
            id: patient.hospitalId,
            name: patient.hospitalName || "",
            address: patient.hospitalAddress || "",
            phoneNumber: patient.hospitalPhone || "",
            email: patient.hospitalEmail || "",
            website: patient.hospitalWebsite || "",
            type: patient.hospitalType || "",
          },
          patientData: {
            id: patient.patientId,
            firstName: patient.patientFirstName,
            lastName: patient.patientLastName || "",
            fullName: patient.patientFullName,
            gender: patient.patientGender,
            age: patient.patientAge,
            dateOfBirth: parseDateOfBirth(patient.patientDOB),
            guardianName: patient.guardianName || "",
            address: patient.address || "",
            phoneNumber: patient.mobileNumber || "",
            email: patient.email || "",
            bloodGroup: patient.bloodGroup || "",
          },
          guardianData: {
            name: patient.guardianName || "",
            age: patient.guardianAge,
            dateOfBirth: parseDateOfBirth(patient.guardianDOB),
            gender: patient.guardianGender || "",
          },
          pathologyInfo: {
            selectedTests,
            testCharge: Number(patient.testCharge) || 0,
            discountType:
              (patient.discountType as "percentage" | "value") || "percentage",
            discountValue: Number(patient.discountValue) || null,
            discountAmount: Number(patient.discountAmount) || 0,
            grandTotal: Number(patient.grandTotal) || 0,
            paidAmount: Number(patient.paidAmount) || 0,
            dueAmount: Number(patient.dueAmount) || 0,
            testDate: patient.testDate || "",
            testCategory: patient.testCategory || "",
            remarks: patient.remarks || "",
            isCompleted: patient.isCompleted || false,
            orderedById: patient.orderedById,
            doneById: patient.doneById,
          },
          alreadyPaid: Number(patient.paidAmount) || 0,
          validationStatus: {
            phone: true,
            email: true,
          },
        });
      },

      setTestCharge: (charge) =>
        set((state) => {
          const { discountType, discountValue, paidAmount } =
            state.pathologyInfo;
          let discountAmount = 0;
          if (discountValue) {
            if (discountType === "percentage") {
              discountAmount = (charge * discountValue) / 100;
            } else {
              discountAmount = discountValue;
            }
          }
          discountAmount = roundMoney(discountAmount);
          const grandTotal = roundMoney(Math.max(0, charge - discountAmount));
          const dueAmount = roundMoney(Math.max(0, grandTotal - paidAmount));

          return {
            pathologyInfo: {
              ...state.pathologyInfo,
              testCharge: charge,
              discountAmount,
              grandTotal,
              dueAmount,
            },
          };
        }),

      setDiscount: (type, value) =>
        set((state) => {
          const { testCharge, paidAmount } = state.pathologyInfo;
          let discountAmount = 0;
          if (value !== null) {
            if (type === "percentage") {
              discountAmount = (testCharge * value) / 100;
            } else {
              discountAmount = value;
            }
          }
          discountAmount = roundMoney(discountAmount);
          const grandTotal = roundMoney(
            Math.max(0, testCharge - discountAmount),
          );
          const dueAmount = roundMoney(Math.max(0, grandTotal - paidAmount));

          return {
            pathologyInfo: {
              ...state.pathologyInfo,
              discountType: type,
              discountValue: value,
              discountAmount,
              grandTotal,
              dueAmount,
            },
          };
        }),

      setPaidAmount: (amount) =>
        set((state) => {
          const { grandTotal } = state.pathologyInfo;
          // Limits are checked on save, never while typing. An unusable value
          // means "no payment now", so it cannot record a refund.
          const paidAmount =
            Number.isFinite(amount) && amount >= 0
              ? amount
              : (state.alreadyPaid ?? 0);
          const dueAmount = roundMoney(Math.max(0, grandTotal - paidAmount));

          return {
            pathologyInfo: {
              ...state.pathologyInfo,
              paidAmount,
              dueAmount,
            },
          };
        }),
    }),
    { name: "pathology-form-store" },
  ),
);

// ═══════════════════════════════════════════════════════════════
// SELECTOR HOOKS
// ═══════════════════════════════════════════════════════════════

export const useHospitalData = () =>
  usePathologyFormStore((state) => state.hospitalData);

export const usePatientData = () =>
  usePathologyFormStore((state) => state.patientData);

export const useGuardianData = () =>
  usePathologyFormStore((state) => state.guardianData);

export const usePathologyInfo = () =>
  usePathologyFormStore((state) => state.pathologyInfo);

export const useAlreadyPaid = () =>
  usePathologyFormStore((state) => state.alreadyPaid);

export const useValidationStatus = () =>
  usePathologyFormStore((state) => state.validationStatus);

// Actions hook with shallow comparison to prevent infinite loops
export const useFormActions = () =>
  usePathologyFormStore(
    useShallow((state) => ({
      setHospitalData: state.setHospitalData,
      updateHospitalField: state.updateHospitalField,
      setPatientData: state.setPatientData,
      updatePatientField: state.updatePatientField,
      setGuardianData: state.setGuardianData,
      updateGuardianField: state.updateGuardianField,
      setPathologyInfo: state.setPathologyInfo,
      updatePathologyInfo: state.updatePathologyInfo,
      setValidationStatus: state.setValidationStatus,
      updateValidation: state.updateValidation,
      resetForm: state.resetForm,
      initializeFormForEdit: state.initializeFormForEdit,
      setTestCharge: state.setTestCharge,
      setDiscount: state.setDiscount,
      setPaidAmount: state.setPaidAmount,
    })),
  );
