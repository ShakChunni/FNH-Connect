import React, { useMemo } from "react";
import { Building2 } from "lucide-react";
import { useAdmissionHospitalData, useAdmissionActions } from "../../../stores";
import HospitalTypeDropdown from "@/components/form-sections/Fields/HospitalTypeDropdown";
import ContactPhoneInput from "@/components/form-sections/Fields/ContactPhoneInput";
import ContactEmailInput from "@/components/form-sections/Fields/ContactEmailInput";
import { TONE_BADGE } from "@/lib/statusStyles";

const AdmissionHospitalDetails: React.FC<{ readonly?: boolean }> = ({
  readonly = false,
}) => {
  const hospitalData = useAdmissionHospitalData();
  const { setHospitalData, setValidationStatus } = useAdmissionActions();

  const hospitalTypes = [
    "Government Hospital",
    "Private Hospital",
    "Clinic",
    "Medical Center",
    "Specialty Center",
    "Other",
  ];

  const inputClassName = useMemo(() => {
    const baseStyle =
      "field h-12 md:h-14 py-2 px-4 w-full";
    return (
      value: string,
      isValid: boolean = true,
      disabled: boolean = false
    ) => {
      let style = disabled
        ? `field-locked cursor-not-allowed ${baseStyle}`
        : baseStyle;
      if (!disabled) {
        if (!isValid && value) {
          style = `field-error ${baseStyle}`;
        } else {
          style += value
            ? ` field-filled`
            : ` field-empty`;
        }
      }
      return style;
    };
  }, []);

  const handleHospitalDataChange = (
    field: keyof typeof hospitalData,
    value: string
  ) => {
    if (readonly) return;
    setHospitalData({ ...hospitalData, [field]: value });
  };

  const isExisting = hospitalData.id !== null;
  const isReadonly = readonly || isExisting;

  return (
    <div>
      {/* Type */}
      <div className="mb-3 sm:mb-4 relative">
        <div className="flex items-center justify-between mb-1.5 sm:mb-2">
          <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold">
            Hospital Type<span className="text-red-600">*</span>
          </label>
          {isExisting && hospitalData.type && (
            <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${TONE_BADGE.info}`}>
              <Building2 className="w-3 h-3 mr-1 text-blue-500" /> Auto-filled
            </span>
          )}
        </div>
        <HospitalTypeDropdown
          value={hospitalData.type}
          onSelect={(v) => handleHospitalDataChange("type", v)}
          options={hospitalTypes}
          disabled={isReadonly}
          inputClassName={inputClassName(hospitalData.type, true, isReadonly)}
        />
      </div>

      {/* Phone */}
      <div className="mb-3 sm:mb-4">
        <div className="flex items-center justify-between mb-1.5 sm:mb-2">
          <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold">
            Phone Number
          </label>
          {isExisting && hospitalData.phoneNumber && (
            <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${TONE_BADGE.info}`}>
              <Building2 className="w-3 h-3 mr-1 text-blue-500" /> Auto-filled
            </span>
          )}
        </div>
        <ContactPhoneInput
          value={hospitalData.phoneNumber}
          onChange={(val) => handleHospitalDataChange("phoneNumber", val)}
          onValidationChange={(isValid) =>
            setValidationStatus({ phone: isValid })
          }
          defaultCountry="BD"
          isAutofilled={isReadonly && !!hospitalData.phoneNumber}
        />
      </div>

      {/* Address */}
      <div className="mb-3 sm:mb-4">
        <div className="flex items-center justify-between mb-1.5 sm:mb-2">
          <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold">
            Address
          </label>
          {isExisting && hospitalData.address && (
            <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${TONE_BADGE.info}`}>
              <Building2 className="w-3 h-3 mr-1 text-clinic" /> Auto-filled
            </span>
          )}
        </div>
        <textarea
          className={`${inputClassName(
            hospitalData.address,
            true,
            isReadonly
          )} resize-none`}
          value={hospitalData.address}
          onChange={(e) => handleHospitalDataChange("address", e.target.value)}
          placeholder="Hospital address"
          rows={2}
          disabled={isReadonly}
        />
      </div>

      {/* Email & Website */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold">
              Email
            </label>
            {isExisting && hospitalData.email && (
              <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${TONE_BADGE.info}`}>
                <Building2 className="w-3 h-3 mr-1 text-clinic" />{" "}
                Auto-filled
              </span>
            )}
          </div>
          <ContactEmailInput
            value={hospitalData.email}
            onChange={(val) => handleHospitalDataChange("email", val)}
            onValidationChange={(isValid) =>
              setValidationStatus({ email: isValid })
            }
            placeholder="Hospital email"
            isAutofilled={isReadonly && !!hospitalData.email}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <label className="block text-slate-700 text-[13px] sm:text-sm font-semibold">
              Website
            </label>
            {isExisting && hospitalData.website && (
              <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${TONE_BADGE.info}`}>
                <Building2 className="w-3 h-3 mr-1 text-clinic" />{" "}
                Auto-filled
              </span>
            )}
          </div>
          <input
            type="url"
            className={inputClassName(hospitalData.website, true, isReadonly)}
            value={hospitalData.website}
            onChange={(e) =>
              handleHospitalDataChange("website", e.target.value)
            }
            placeholder="Hospital website"
            disabled={isReadonly}
          />
        </div>
      </div>
    </div>
  );
};

export default AdmissionHospitalDetails;
