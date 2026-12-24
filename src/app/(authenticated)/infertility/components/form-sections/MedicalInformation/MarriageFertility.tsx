import React, { useMemo } from "react";
import { Baby } from "lucide-react";
import {
  useInfertilityMedicalInfo,
  useInfertilityActions,
} from "../../../stores";
import InfertilityTypeDropdown from "../../../../../../components/form-sections/Fields/InfertilityTypeDropdown";

import NumberInput from "@/components/form-sections/Fields/NumberInput";

const INFERTILITY_TYPES = ["Primary", "Secondary"];

const MarriageFertility: React.FC = () => {
  const medicalInfo = useInfertilityMedicalInfo();
  const { updateMedicalInfo } = useInfertilityActions();

  const inputClassName = useMemo(() => {
    const baseStyle =
      "field h-12 md:h-14 py-2 px-4 w-full";
    return (
      value: string | number | null,
      isValid: boolean = true,
      disabled: boolean = false
    ) => {
      let style = disabled
        ? `field-locked cursor-not-allowed ${baseStyle}`
        : baseStyle;
      if (!disabled && !isValid && value !== null && value !== "") {
        // Simple number validation visual
        style = `field-error ${baseStyle}`;
      }
      // We can assume valid for now or add complex logic
      if (!disabled && value !== "" && value !== null) {
        style += ` field-filled`;
      } else if (!disabled) {
        style += ` field-empty`;
      }
      return style;
    };
  }, []);

  const isNumberValid = (v: number | null) =>
    v === null || (!isNaN(Number(v)) && Number(v) >= 0);

  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-2">
        <Baby size={20} className="text-clinic" />
        <span className="text-base sm:text-lg font-bold text-slate-800">
          Marriage & Fertility History
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-[13px] sm:text-sm font-semibold text-slate-700 mb-1.5 sm:mb-2">
            Years Married
          </label>
          <NumberInput
            value={medicalInfo.yearsMarried ?? ""}
            onChange={(e) =>
              updateMedicalInfo(
                "yearsMarried",
                e.target.value ? parseInt(e.target.value) : null
              )
            }
            className={inputClassName(
              medicalInfo.yearsMarried,
              isNumberValid(medicalInfo.yearsMarried)
            )}
            placeholder="Enter years married"
          />
        </div>
        <div>
          <label className="block text-[13px] sm:text-sm font-semibold text-slate-700 mb-1.5 sm:mb-2">
            Years Trying to Conceive
          </label>
          <NumberInput
            value={medicalInfo.yearsTrying ?? ""}
            onChange={(e) =>
              updateMedicalInfo(
                "yearsTrying",
                e.target.value ? parseInt(e.target.value) : null
              )
            }
            className={inputClassName(
              medicalInfo.yearsTrying,
              isNumberValid(medicalInfo.yearsTrying)
            )}
            placeholder="Enter years trying"
          />
        </div>
        <div>
          <label className="block text-[13px] sm:text-sm font-semibold text-slate-700 mb-1.5 sm:mb-2">
            HSI Center Type
          </label>
          <InfertilityTypeDropdown
            value={medicalInfo.infertilityType}
            onSelect={(v) => updateMedicalInfo("infertilityType", v)}
            options={INFERTILITY_TYPES}
            inputClassName={inputClassName(medicalInfo.infertilityType)}
          />
        </div>
      </div>
    </div>
  );
};
export default MarriageFertility;
