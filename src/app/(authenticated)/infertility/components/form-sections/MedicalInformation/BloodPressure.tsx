import React, { useMemo } from "react";
import { Droplets } from "lucide-react";
import {
  useInfertilityMedicalInfo,
  useInfertilityActions,
} from "../../../stores";

const BloodPressure: React.FC = () => {
  const medicalInfo = useInfertilityMedicalInfo();
  const { updateMedicalInfo } = useInfertilityActions();

  const inputClassName = useMemo(() => {
    const baseStyle =
      "field h-12 md:h-14 py-2 px-4 w-full";
    return (value: string) =>
      value
        ? `field-filled ${baseStyle}`
        : `field-empty ${baseStyle}`;
  }, []);

  return (
    <div className="mb-6 border-t border-slate-200 pt-6 mt-6">
      <div className="flex items-center gap-2 mb-2">
        <Droplets size={20} className="text-clinic" />
        <span className="text-base sm:text-lg font-bold text-slate-800">
          Blood Pressure
        </span>
      </div>
      <input
        type="text"
        value={medicalInfo.bloodPressure}
        onChange={(e) => updateMedicalInfo("bloodPressure", e.target.value)}
        placeholder="e.g., 120/80"
        className={inputClassName(medicalInfo.bloodPressure)}
      />
    </div>
  );
};
export default BloodPressure;
