"use client";

import React, { useCallback, useEffect, useRef } from "react";
import { Save, Beaker } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  modalVariants,
  backdropVariants,
  preserveLockBodyScroll,
  preserveUnlockBodyScroll,
} from "@/components/ui/modal-animations";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { InvestigationInformation } from "../form-sections/InvestigationInformation";
import { useInfertilityTestFormStore } from "../../stores/testFormStore";
import { INFERTILITY_ORDERING_DOCTOR_ID } from "../../stores/testFormStore";
import { useEditInfertilityTest } from "../../hooks/useEditInfertilityTest";
import { InfertilityTestData } from "../../types";
import { useNotification } from "@/hooks/useNotification";
import { buildInvestigationSubjectCards } from "../../utils/investigationSubjects";
import { formatBDT } from "@/lib/timezone";
import { getPaymentIssue } from "@/lib/paymentCollection";

interface EditInvestigationModalProps {
  isOpen: boolean;
  onClose: () => void;
  investigationData: InfertilityTestData;
}

export const EditInvestigationModal: React.FC<EditInvestigationModalProps> = ({
  isOpen,
  onClose,
  investigationData,
}) => {
  const popupRef = useRef<HTMLDivElement>(null);
  const { initializeFormForEdit, resetForm, testInfo, alreadyPaid, openedGrandTotal } =
    useInfertilityTestFormStore();
  const { editPatient: updateInvestigation, isPending: isSubmitting } = useEditInfertilityTest();
  const { showNotification } = useNotification();
  const subjectCards = buildInvestigationSubjectCards({
    patientName: investigationData.patientFullName,
    patientGender: investigationData.patientGender,
    patientAge: investigationData.patientAge,
    patientDateOfBirth: investigationData.patientDOB,
    patientPhone: investigationData.mobileNumber,
    spouseName: investigationData.guardianName,
    spouseGender: investigationData.guardianGender,
    spouseAge: investigationData.guardianAge,
    spouseDateOfBirth: investigationData.guardianDOB,
  });

  // Initialize form when modal opens
  useEffect(() => {
    if (isOpen && investigationData) {
      initializeFormForEdit(investigationData);
    }
  }, [isOpen, investigationData, initializeFormForEdit]);

  // Leaving the page skips the exit animation, and the store outlives this component.
  useEffect(() => () => resetForm(), [resetForm]);

  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    onClose();
  }, [isSubmitting, onClose]);

  const handleSubmit = useCallback(() => {
    if (isSubmitting) return;

    if (testInfo.subjectType === "UNKNOWN") {
      showNotification(
        "Choose Patient or Spouse before saving this migrated investigation",
        "error",
      );
      return;
    }

    if (testInfo.subjectType === "SPOUSE" && !subjectCards.spouse.isAvailable) {
      showNotification(
        "Spouse details are missing for this case. Update the patient record first.",
        "error",
      );
      return;
    }

    if (testInfo.selectedTests.length === 0) {
      showNotification("Select at least one investigation", "error");
      return;
    }

    if (alreadyPaid === null) {
      showNotification("Close this form and open the investigation again", "error");
      return;
    }

    const paymentIssue = getPaymentIssue({
      grandTotal: testInfo.grandTotal,
      paidAmount: testInfo.paidAmount,
      alreadyPaid,
      unchangedGrandTotal: openedGrandTotal ?? undefined,
    });
    if (paymentIssue) {
      showNotification(paymentIssue, "error");
      return;
    }

    // The form shows "%" when the record has no discount. Leave the saved value
    // alone in that case, or the server treats it as a changed bill.
    const hasDiscount = Boolean(testInfo.discountValue || investigationData.discountValue);

    updateInvestigation(
      {
        ...investigationData,
        subjectType: testInfo.subjectType,
        subjectNameSnapshot:
          testInfo.subjectType === "SPOUSE"
            ? subjectCards.spouse.displayName
            : null,
        selectedTests: testInfo.selectedTests,
        testResults: { tests: testInfo.selectedTests },
        testCharge: testInfo.testCharge,
        discountType: hasDiscount ? testInfo.discountType : undefined,
        discountValue: hasDiscount ? testInfo.discountValue : undefined,
        discountAmount: testInfo.discountAmount || 0,
        grandTotal: testInfo.grandTotal,
        paidAmount: testInfo.paidAmount,
        expectedPaidAmount: alreadyPaid,
        dueAmount: testInfo.dueAmount,
        orderedById: INFERTILITY_ORDERING_DOCTOR_ID,
        remarks: testInfo.remarks,
        isCompleted: testInfo.isCompleted,
      },
      {
        onSuccess: () => {
          handleClose();
        },
      }
    );
  }, [
    alreadyPaid,
    handleClose,
    investigationData,
    isSubmitting,
    openedGrandTotal,
    showNotification,
    subjectCards,
    testInfo,
    updateInvestigation,
  ]);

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
      if (e.key === "Escape") handleClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleClose]);

  return (
    <AnimatePresence mode="wait" onExitComplete={() => resetForm()}>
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
            aria-label="Edit Investigation"
            className="clinic-dialog flex h-[min(94dvh,58rem)] w-[calc(100%-1rem)] min-w-0 flex-col rounded-2xl bg-white sm:rounded-2xl max-w-4xl"
            onClick={(e) => e.stopPropagation()}
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <ModalHeader
              icon={Beaker}
              iconColor="portal"
              title="Edit Investigation"
              subtitle={`Update details for investigation #${investigationData.testNumber}`}
              onClose={handleClose}
              isDisabled={isSubmitting}
            />

            <div className="clinic-dialog-body flex-1 overflow-y-auto p-3 sm:p-5 md:p-6">
              <div className="bg-slate-50 rounded-2xl p-4 mb-6 border border-slate-100">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Patient Name</p>
                    <p className="text-sm font-semibold text-slate-700">{investigationData.patientFullName}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Case Number</p>
                    <p className="text-sm font-semibold text-slate-700">{investigationData.caseNumber}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Test Date</p>
                    <p className="text-sm font-semibold text-slate-700">
                      {formatBDT(investigationData.testDate, "d MMM yyyy")}
                    </p>
                  </div>
                </div>
              </div>

              <InvestigationInformation
                patientSubject={subjectCards.patient}
                spouseSubject={subjectCards.spouse}
              />
            </div>

            <ModalFooter
              onCancel={handleClose}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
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
