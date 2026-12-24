import { ClinicalSectionHeading } from "@/components/ui/ClinicalFormPieces";
import React, { useMemo, useEffect, useState } from "react";
import { Beaker } from "lucide-react";
import {
  usePathologyPathologyInfo,
  usePathologyAlreadyPaid,
  usePathologyActions,
} from "../../../stores";
import PathologyTestsDropdown from "../../../../../../components/form-sections/Fields/PathologyTestsDropdown";
import OrderingDoctorDropdown from "./OrderingDoctorDropdown";

import NumberInput from "@/components/form-sections/Fields/NumberInput";
import { PaymentCollection } from "@/components/form-sections/PaymentCollection";

const PathologyInformation: React.FC = () => {
  const pathologyInfo = usePathologyPathologyInfo();
  const alreadyPaid = usePathologyAlreadyPaid();
  // Destructure smart actions
  const { updatePathologyInfo, setTestCharge, setDiscount, setPaidAmount } =
    usePathologyActions();

  // Local state for discount input to handle empty strings gracefully while user types
  const [discountInput, setDiscountInput] = useState<number | "">("");

  // Sync local input with store ONLY when store changes (e.g. initial load or reset)
  // We use a ref to track if the change came from a local user event to avoid cursor jumps or fighting
  useEffect(() => {
    // Only check if it's strictly different null/undefined logic
    const storeVal = pathologyInfo.discountValue;
    if (storeVal === null && discountInput !== "") {
      setDiscountInput("");
    } else if (storeVal !== null && storeVal !== discountInput) {
      setDiscountInput(storeVal);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathologyInfo.discountValue]);

  // Auto-fill test date with current BDT time on component mount
  useEffect(() => {
    if (!pathologyInfo.testDate) {
      // Get current time in BDT (UTC+6)
      const now = new Date();
      const bdtOffset = 6 * 60; // BDT is UTC+6
      const utcTime = now.getTime() + now.getTimezoneOffset() * 60000;
      const bdtTime = new Date(utcTime + bdtOffset * 60000);

      // Format as ISO string for date input (YYYY-MM-DD)
      const dateString = bdtTime.toISOString().split("T")[0];

      updatePathologyInfo("testDate", dateString);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handlers
  const handleTestsChange = (tests: string[], total: number) => {
    // Field updates only: writing back the whole object could restore an old payment
    updatePathologyInfo("selectedTests", tests);
    setTestCharge(total);
  };

  const handleDiscountTypeChange = (type: "percentage" | "value") => {
    // Use smart action
    const currentVal = discountInput === "" ? null : discountInput;
    setDiscount(type, currentVal);
  };

  const handleDiscountInputChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const val = e.target.value;
    if (val === "") {
      setDiscountInput("");
      setDiscount(pathologyInfo.discountType as "percentage" | "value", null);
    } else {
      const numVal = Number(val);
      setDiscountInput(numVal);
      setDiscount(pathologyInfo.discountType as "percentage" | "value", numVal);
    }
  };

  const inputClassName = useMemo(() => {
    const baseStyle =
      "field h-12 md:h-14 py-2 px-4 w-full cursor-pointer";
    return (value: string | number, readonly: boolean = false) => {
      if (readonly) {
        return `field-locked cursor-not-allowed ${baseStyle}`;
      }
      return value
        ? `field-filled ${baseStyle}`
        : `field-empty ${baseStyle}`;
    };
  }, []);

  // Handle discount input change - allow empty string for better UX
  const handleDiscountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val === "") {
      setDiscountInput("");
    } else {
      setDiscountInput(Number(val));
    }
  };

  return (
    <div id="pathology" className="mt-2 sm:mt-0 mb-6 sm:mb-8 md:mb-10">
      <ClinicalSectionHeading icon={Beaker} title="Pathology Test Information" description="Select tests and configure payment details" />

      {/* Ordered By Doctor - At the top */}
      <div className="mb-6">
        <h4 className="text-sm font-bold text-slate-800 mb-4">
          Ordering Doctor
        </h4>
        <div>
          <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
            Ordered By<span className="text-red-600">*</span>
          </label>
          <OrderingDoctorDropdown
            value={pathologyInfo.orderedById}
            onSelect={(doctorId) =>
              updatePathologyInfo("orderedById", doctorId)
            }
            inputClassName={inputClassName(
              pathologyInfo.orderedById?.toString() || "",
              false
            )}
          />
          <p className="text-xs text-slate-500 mt-1">
            Select a doctor or &ldquo;Self&rdquo; if patient is self-referred
          </p>
        </div>
      </div>

      {/* Test Selection with New Dropdown Component */}
      <div className="mb-6">
        <PathologyTestsDropdown
          selectedTests={pathologyInfo.selectedTests}
          onTestsChange={handleTestsChange}
        />
      </div>

      {/* Test Date - Auto-filled, readonly */}
      <div className="mb-6 pt-6 border-t border-slate-200">
        <h4 className="text-sm font-bold text-slate-800 mb-4">Test Details</h4>
        <div>
          <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
            Test Date{" "}
            <span className="text-xs font-normal text-slate-500">
              (Auto-filled)
            </span>
          </label>
          <input
            type="text"
            className={inputClassName(pathologyInfo.testDate || "", true)}
            value={
              pathologyInfo.testDate
                ? (() => {
                    const d = new Date(pathologyInfo.testDate);
                    const day = String(d.getDate()).padStart(2, "0");
                    const month = String(d.getMonth() + 1).padStart(2, "0");
                    const year = d.getFullYear();
                    return `${day}/${month}/${year}`;
                  })()
                : ""
            }
            readOnly
            placeholder="Auto-filled with current date"
          />
          <p className="text-xs text-slate-500 mt-1">
            Test date is automatically set to today&apos;s date (Bangladesh
            Time)
          </p>
        </div>
      </div>

      {/* Financial Information - Simplified Layout */}
      <div className="mt-6 pt-6 border-t border-slate-200">
        <h4 className="text-sm font-bold text-slate-800 mb-4">
          Financial Information
        </h4>

        <div className="space-y-4">
          {/* Test Charge (Auto-calculated - Readonly) - Full Width */}
          <div>
            <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
              Test Charge (BDT){" "}
              <span className="text-xs font-normal text-slate-500">
                (Auto-calculated)
              </span>
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-semibold">
                ৳
              </span>
              <NumberInput
                className={`${inputClassName(
                  pathologyInfo.testCharge,
                  true
                )} pl-10 font-semibold tabular-nums`}
                value={pathologyInfo.testCharge}
                readOnly
                placeholder="Auto-calculated from selected tests"
              />
            </div>
          </div>

          {/* Discount with Integrated Type Switcher - Full Width */}
          <div>
            <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
              Discount
            </label>

            {/* Input with integrated switcher */}
            <div className={`field relative flex h-12 items-stretch overflow-hidden md:h-14 ${discountInput ? "field-filled" : "field-empty"}`}>
              {/* Discount Input */}
              <NumberInput
                className="flex-1 px-4 py-2 min-w-0 bg-transparent outline-none cursor-pointer"
                value={discountInput}
                onChange={handleDiscountInputChange}
                placeholder="Enter discount amount"
                min="0"
                max={
                  pathologyInfo.discountType === "percentage"
                    ? 100
                    : pathologyInfo.testCharge
                }
              />

              {/* Integrated Type Switcher */}
              <div className="flex items-center border-l border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => handleDiscountTypeChange("percentage")}
                  className={`px-3 sm:px-4 h-full text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    pathologyInfo.discountType === "percentage"
                      ? "bg-clinic text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => handleDiscountTypeChange("value")}
                  className={`px-3 sm:px-4 h-full text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    pathologyInfo.discountType === "value"
                      ? "bg-clinic text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  ৳
                </button>
              </div>
            </div>

            {/* Discount Summary - Always visible when there's a test charge */}
            {pathologyInfo.testCharge > 0 && (
              <div className="mt-2 p-2.5 bg-emerald-50 rounded-lg border border-emerald-200">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">Patient saves:</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    ৳{(pathologyInfo.discountAmount || 0).toLocaleString()}
                    {pathologyInfo.discountType === "percentage" &&
                      discountInput !== "" &&
                      discountInput > 0 && (
                        <span className="text-slate-500 font-normal ml-1">
                          ({discountInput}%)
                        </span>
                      )}
                  </span>
                </div>
              </div>
            )}
          </div>

          <PaymentCollection
            grandTotal={pathologyInfo.grandTotal}
            paidAmount={pathologyInfo.paidAmount}
            alreadyPaid={alreadyPaid}
            onPaidAmountChange={setPaidAmount}
          />
        </div>
      </div>

      {/* Additional Notes */}
      <div className="mt-6 pt-6 border-t border-slate-200">
        <h4 className="text-sm font-bold text-slate-800 mb-4">
          Additional Information
        </h4>

        <div className="grid grid-cols-1 gap-4">
          {/* Remarks */}
          <div>
            <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
              Remarks / Notes
            </label>
            <textarea
              className={`${inputClassName(
                pathologyInfo.remarks,
                false
              )} resize-none`}
              value={pathologyInfo.remarks}
              onChange={(e) => updatePathologyInfo("remarks", e.target.value)}
              placeholder="Additional notes or remarks"
              rows={3}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(PathologyInformation);
