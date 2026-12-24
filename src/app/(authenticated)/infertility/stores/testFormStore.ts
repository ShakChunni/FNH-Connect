/**
 * Form Data Store for InfertilityTest Module
 * Manages hospital, patient, guardian, and infertilityTest information for Add/Edit modals
 */

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";
import type {
  HospitalData,
  PatientData,
  SpouseInfo,
  InfertilityTestInfo,
  ValidationStatus,
  InfertilityTestData,
} from "../types";
import { parseDateOfBirth } from "@/lib/dateOfBirth";
import { roundMoney } from "@/lib/paymentCollection";

export const INFERTILITY_ORDERING_DOCTOR_ID = 3;

// ═══════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═══════════════════════════════════════════════════════════════

interface FormState {
  hospitalData: HospitalData;
  patientData: PatientData;
  guardianData: SpouseInfo;
  testInfo: InfertilityTestInfo;
  /** Total paid on the saved record when it was opened; null for a new investigation. */
  alreadyPaid: number | null;
  /** Grand total on the saved record when it was opened; null for a new investigation. */
  openedGrandTotal: number | null;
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
  setGuardianData: (data: SpouseInfo) => void;
  updateGuardianField: (
    field: keyof SpouseInfo,
    value: string | number | Date | null,
  ) => void;

  // InfertilityTest info actions
  setInfertilityTestInfo: (data: InfertilityTestInfo) => void;
  updateInfertilityTestInfo: (
    field: keyof InfertilityTestInfo,
    value: string | number | boolean | string[] | Date | null,
  ) => void;

  // Validation actions
  setValidationStatus: (status: ValidationStatus) => void;
  updateValidation: (field: keyof ValidationStatus, value: boolean) => void;

  // Form management
  resetForm: () => void;
  initializeFormForEdit: (patient: InfertilityTestData) => void;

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
    occupation: "",
  },
  guardianData: {
    name: "",
    age: null,
    dateOfBirth: null,
    gender: "",
    occupation: "",
  },
  testInfo: {
    subjectType: "PATIENT",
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
    orderedById: INFERTILITY_ORDERING_DOCTOR_ID, // Prof. Dr. Sufia Khatun
    doneById: null,
    subjectNameSnapshot: null,
  },
  alreadyPaid: null,
  openedGrandTotal: null,
  validationStatus: {
    phone: true,
    email: true,
  },
};

/** Same rounding as calculateInfertilityBill, so the form matches what is saved. */
const calculateTotals = (
  testInfo: InfertilityTestInfo,
): Pick<InfertilityTestInfo, "discountAmount" | "grandTotal" | "dueAmount"> => {
  const { testCharge, discountType, discountValue, paidAmount } = testInfo;
  const value = discountValue ?? 0;
  const discountAmount = roundMoney(
    discountType === "percentage" ? (testCharge * value) / 100 : value,
  );
  const grandTotal = roundMoney(Math.max(0, testCharge - discountAmount));
  return {
    discountAmount,
    grandTotal,
    dueAmount: roundMoney(Math.max(0, grandTotal - paidAmount)),
  };
};

// ═══════════════════════════════════════════════════════════════
// STORE CREATION
// ═══════════════════════════════════════════════════════════════

export const useInfertilityTestFormStore = create<FormState & FormActions>()(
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

      // InfertilityTest info actions
      setInfertilityTestInfo: (data) => set({ testInfo: data }),

      updateInfertilityTestInfo: (field, value) =>
        set((state) => ({
          testInfo: { ...state.testInfo, [field]: value },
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

        const grandTotal = Math.max(0, Number(patient.grandTotal) || 0);
        const paidAmount = Math.max(0, Number(patient.paidAmount) || 0);
        const dueAmount = roundMoney(Math.max(0, grandTotal - paidAmount));

        set({
          alreadyPaid: paidAmount,
          openedGrandTotal: grandTotal,
          hospitalData: {
            id: null,
            name: patient.hospitalName || "",
            address: patient.hospitalAddress || "",
            phoneNumber: patient.hospitalPhone || "",
            email: patient.hospitalEmail || "",
            website: patient.hospitalWebsite || "",
            type: patient.hospitalType || "",
          },
          patientData: {
            id: null,
            firstName: patient.patientFirstName || "",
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
            occupation: "",
          },
          guardianData: {
            name: patient.guardianName || "",
            age: patient.guardianAge ?? null,
            dateOfBirth: parseDateOfBirth(patient.guardianDOB ?? null),
            gender: patient.guardianGender || "",
            occupation: "",
          },
          testInfo: {
            subjectType: patient.subjectType,
            selectedTests,
            testCharge: Number(patient.testCharge) || 0,
            discountType:
              (patient.discountType as "percentage" | "value") || "percentage",
            discountValue: Number(patient.discountValue) || null,
            discountAmount: Number(patient.discountAmount) || 0,
            grandTotal,
            paidAmount,
            dueAmount,
            testDate: patient.testDate || "",
            testCategory: patient.testCategory || "",
            remarks: patient.remarks || "",
            isCompleted: patient.isCompleted || false,
            orderedById: INFERTILITY_ORDERING_DOCTOR_ID,
            doneById: patient.doneById,
            subjectNameSnapshot: patient.subjectNameSnapshot,
          },
          validationStatus: {
            phone: true,
            email: true,
          },
        });
      },

      setTestCharge: (charge) =>
        set((state) => {
          const testInfo = { ...state.testInfo, testCharge: charge };
          return { testInfo: { ...testInfo, ...calculateTotals(testInfo) } };
        }),

      setDiscount: (type, value) =>
        set((state) => {
          const testInfo = {
            ...state.testInfo,
            discountType: type,
            discountValue: value,
          };
          return { testInfo: { ...testInfo, ...calculateTotals(testInfo) } };
        }),

      // Never cap at the grand total here: that rewrites the amount while it is
      // being typed. getPaymentIssue reports the limit and blocks the save.
      setPaidAmount: (amount) =>
        set((state) => {
          if (!Number.isFinite(amount)) return state;
          const paidAmount = Math.max(0, amount);
          return {
            testInfo: {
              ...state.testInfo,
              paidAmount,
              dueAmount: roundMoney(
                Math.max(0, state.testInfo.grandTotal - paidAmount),
              ),
            },
          };
        }),
    }),
    { name: "infertilityTest-form-store" },
  ),
);

// ═══════════════════════════════════════════════════════════════
// SELECTOR HOOKS
// ═══════════════════════════════════════════════════════════════

export const useHospitalData = () =>
  useInfertilityTestFormStore((state) => state.hospitalData);

export const usePatientData = () =>
  useInfertilityTestFormStore((state) => state.patientData);

export const useGuardianData = () =>
  useInfertilityTestFormStore((state) => state.guardianData);

export const useInfertilityTestInfo = () =>
  useInfertilityTestFormStore((state) => state.testInfo);

export const useAlreadyPaid = () =>
  useInfertilityTestFormStore((state) => state.alreadyPaid);

export const useOpenedGrandTotal = () =>
  useInfertilityTestFormStore((state) => state.openedGrandTotal);

export const useValidationStatus = () =>
  useInfertilityTestFormStore((state) => state.validationStatus);

// Actions hook with shallow comparison to prevent infinite loops
export const useFormActions = () =>
  useInfertilityTestFormStore(
    useShallow((state) => ({
      setHospitalData: state.setHospitalData,
      updateHospitalField: state.updateHospitalField,
      setPatientData: state.setPatientData,
      updatePatientField: state.updatePatientField,
      setGuardianData: state.setGuardianData,
      updateGuardianField: state.updateGuardianField,
      setInfertilityTestInfo: state.setInfertilityTestInfo,
      updateInfertilityTestInfo: state.updateInfertilityTestInfo,
      setValidationStatus: state.setValidationStatus,
      updateValidation: state.updateValidation,
      resetForm: state.resetForm,
      initializeFormForEdit: state.initializeFormForEdit,
      setTestCharge: state.setTestCharge,
      setDiscount: state.setDiscount,
      setPaidAmount: state.setPaidAmount,
    })),
  );
