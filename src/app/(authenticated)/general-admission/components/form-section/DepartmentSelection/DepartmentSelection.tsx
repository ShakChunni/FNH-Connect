"use client";
import { ClinicalSectionHeading } from "@/components/ui/ClinicalFormPieces";
import React, { useId, useMemo } from "react";
import { Stethoscope } from "lucide-react";
import {
  useAdmissionDepartmentData,
  useAdmissionDoctorData,
  useAdmissionInfo,
  useAdmissionActions,
} from "../../../stores";
import DepartmentDropdown from "./DepartmentDropdown";
import DoctorDropdown from "./DoctorDropdown";
import type { Department, Doctor } from "../../../types";
import { formatDoctorDisplayName } from "@/lib/doctorRank";

interface DepartmentSelectionProps {
  readonly?: boolean;
  allowEditComplaint?: boolean;
  allowDoctorEdit?: boolean;
  hideWardRoom?: boolean;
}

const DepartmentSelection: React.FC<DepartmentSelectionProps> = ({
  readonly = false,
  allowEditComplaint = false,
  allowDoctorEdit = false,
  hideWardRoom = false,
}) => {
  const fieldId = useId();
  const departmentData = useAdmissionDepartmentData();
  const doctorData = useAdmissionDoctorData();
  const { setDepartmentData, setDoctorData } = useAdmissionActions();

  const inputClassName = useMemo(() => {
    const baseStyle =
      "field h-12 md:h-14 py-2 px-4 w-full cursor-pointer";
    return (value: string | number | null, disabled: boolean = false) => {
      if (disabled) {
        return `field-locked cursor-not-allowed ${baseStyle}`;
      }
      const hasValue = value !== null && value !== "";
      return hasValue
        ? `field-filled ${baseStyle}`
        : `field-empty ${baseStyle}`;
    };
  }, []);

  const handleDepartmentChange = (
    id: number | null,
    department?: Department
  ) => {
    setDepartmentData({
      id: id || null,
      name: department?.name || "",
    });
  };

  const handleDoctorChange = (id: number | null, doctor?: Doctor) => {
    setDoctorData({
      id: id || null,
      fullName: doctor?.fullName || "",
      specialization: doctor?.specialization || "",
    });
  };

  const admissionInfo = useAdmissionInfo();
  const { updateAdmissionInfo } = useAdmissionActions();

  const getDescription = () => {
    if (departmentData.id && doctorData.id) {
      return `${departmentData.name} • ${formatDoctorDisplayName(doctorData.fullName)}`;
    }
    return "Select admission department and referring doctor";
  };

  return (
    <div>
      <ClinicalSectionHeading icon={Stethoscope} title="Department & Doctor" description={getDescription()} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Department Dropdown */}
        <div>
          <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
            Department<span className="text-red-600">*</span>
          </label>
          <DepartmentDropdown
            value={departmentData.id}
            onSelect={handleDepartmentChange}
            disabled={readonly}
            inputClassName={inputClassName(departmentData.id, readonly)}
          />
        </div>

        {/* Doctor Dropdown */}
        <div>
          <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
            Referred By / Doctor<span className="text-red-600">*</span>
          </label>
          <DoctorDropdown
            value={doctorData.id}
            onSelect={handleDoctorChange}
            disabled={readonly && !allowDoctorEdit}
            inputClassName={inputClassName(
              doctorData.id,
              readonly && !allowDoctorEdit
            )}
          />
        </div>

        {/* Chief Complaint - Full Width Row */}
        <div className="sm:col-span-2 mt-2">
          <label htmlFor={`${fieldId}-complaint`} className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
            Chief Complaint
          </label>
          <textarea id={`${fieldId}-complaint`}
            className={`${inputClassName(
              admissionInfo.chiefComplaint,
              readonly && !allowEditComplaint
            )} min-h-[100px] resize-none py-3`}
            placeholder="Enter patient's chief complaint / reasons for admission..."
            value={admissionInfo.chiefComplaint}
            onChange={(e) =>
              updateAdmissionInfo("chiefComplaint", e.target.value)
            }
            disabled={readonly && !allowEditComplaint}
          />
        </div>

        {/* Ward & Room - Grid Row */}
        {!hideWardRoom && (
          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
            {/* Ward / Cabin */}
            <div>
              <label htmlFor={`${fieldId}-ward`} className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
                Ward / Cabin
              </label>
              <input id={`${fieldId}-ward`}
                type="text"
                className={inputClassName(
                  admissionInfo.ward,
                  readonly && !allowEditComplaint
                )}
                placeholder="Enter Ward/Cabin (e.g. Male Ward)"
                value={admissionInfo.ward || ""}
                onChange={(e) => updateAdmissionInfo("ward", e.target.value)}
                disabled={readonly && !allowEditComplaint}
              />
            </div>

            {/* Room / Seat Number */}
            <div>
              <label htmlFor={`${fieldId}-seat`} className="block text-slate-700 text-[13px] sm:text-sm font-semibold mb-1.5 sm:mb-2">
                Room / Seat No.
              </label>
              <input id={`${fieldId}-seat`}
                type="text"
                className={inputClassName(
                  admissionInfo.seatNumber,
                  readonly && !allowEditComplaint
                )}
                placeholder="Enter Room/Seat No (e.g. 102)"
                value={admissionInfo.seatNumber || ""}
                onChange={(e) =>
                  updateAdmissionInfo("seatNumber", e.target.value)
                }
                disabled={readonly && !allowEditComplaint}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(DepartmentSelection);
