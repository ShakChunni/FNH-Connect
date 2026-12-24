import React, { useId, useMemo } from "react";
import { Activity } from "lucide-react";
import { ClinicalSectionHeading } from "@/components/ui/ClinicalFormPieces";
import { useAdmissionInfo, useAdmissionActions } from "../../../stores";
import { ADMISSION_STATUS_OPTIONS, AdmissionStatus } from "../../../types";
import StatusDropdown from "@/components/form-sections/Fields/StatusDropdown";

/** Lets the bill section take staff straight to the missing room number. */
export const SEAT_NUMBER_INPUT_ID = "admission-seat-number";

const AdmissionStatusSection: React.FC = () => {
  const fieldId = useId();
  const admissionInfo = useAdmissionInfo();
  const { updateAdmissionInfo } = useAdmissionActions();

  const inputClassName = useMemo(() => {
    const baseStyle =
      "field h-12 md:h-14 py-2 px-4 w-full";
    return (value: string) =>
      value
        ? `field-filled ${baseStyle}`
        : `field-empty ${baseStyle}`;
  }, []);

  // Get status options as string array for dropdown
  const statusOptions = useMemo(
    () => ADMISSION_STATUS_OPTIONS.map((opt) => opt.label),
    []
  );

  // Get current status label
  const currentStatusLabel = useMemo(() => {
    const option = ADMISSION_STATUS_OPTIONS.find(
      (o) => o.value === admissionInfo.status
    );
    return option?.label || admissionInfo.status;
  }, [admissionInfo.status]);

  // Handle status selection - convert label back to value
  const handleStatusSelect = (label: string) => {
    const option = ADMISSION_STATUS_OPTIONS.find((o) => o.label === label);
    if (option) {
      updateAdmissionInfo("status", option.value as AdmissionStatus);
    }
  };

  return (
    <div>
      <ClinicalSectionHeading icon={Activity} title="Status & room" />

      {/* Form Content */}
      <div className="space-y-4 sm:space-y-5">
        {/* Status Dropdown */}
        <div>
          <span className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
            Status
          </span>
          <StatusDropdown
            value={currentStatusLabel}
            onSelect={handleStatusSelect}
            options={statusOptions}
            inputClassName={inputClassName(admissionInfo.status)}
          />
        </div>

        {/* Room/Ward */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor={SEAT_NUMBER_INPUT_ID} className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
              Room / Seat Number
            </label>
            <input id={SEAT_NUMBER_INPUT_ID}
              type="text"
              className={inputClassName(admissionInfo.seatNumber)}
              value={admissionInfo.seatNumber}
              onChange={(e) =>
                updateAdmissionInfo("seatNumber", e.target.value)
              }
              placeholder="e.g., Room 101, Bed A"
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-ward`} className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
              Ward
            </label>
            <input id={`${fieldId}-ward`}
              type="text"
              className={inputClassName(admissionInfo.ward)}
              value={admissionInfo.ward}
              onChange={(e) => updateAdmissionInfo("ward", e.target.value)}
              placeholder="e.g., General Ward, ICU"
            />
          </div>
        </div>

        {/* Medical Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor={`${fieldId}-diagnosis`} className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
              Diagnosis
            </label>
            <input id={`${fieldId}-diagnosis`}
              type="text"
              className={inputClassName(admissionInfo.diagnosis)}
              value={admissionInfo.diagnosis}
              onChange={(e) => updateAdmissionInfo("diagnosis", e.target.value)}
              placeholder="Enter diagnosis"
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-otType`} className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
              OT Type
            </label>
            <input id={`${fieldId}-otType`}
              type="text"
              className={inputClassName(admissionInfo.otType)}
              value={admissionInfo.otType}
              onChange={(e) => updateAdmissionInfo("otType", e.target.value)}
              placeholder="e.g., LUCS, D&E"
            />
          </div>
        </div>

        {/* Treatment */}
        <div>
          <label htmlFor={`${fieldId}-treatment`} className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
            Treatment
          </label>
          <textarea id={`${fieldId}-treatment`}
            className={`${inputClassName(admissionInfo.treatment)} resize-none`}
            value={admissionInfo.treatment}
            onChange={(e) => updateAdmissionInfo("treatment", e.target.value)}
            placeholder="Treatment details..."
            rows={2}
          />
        </div>

        {/* Remarks */}
        <div>
          <label htmlFor={`${fieldId}-remarks`} className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
            Remarks
          </label>
          <textarea id={`${fieldId}-remarks`}
            className={`${inputClassName(admissionInfo.remarks)} resize-none`}
            value={admissionInfo.remarks}
            onChange={(e) => updateAdmissionInfo("remarks", e.target.value)}
            placeholder="Additional notes..."
            rows={2}
          />
        </div>
      </div>
    </div>
  );
};

export default AdmissionStatusSection;
