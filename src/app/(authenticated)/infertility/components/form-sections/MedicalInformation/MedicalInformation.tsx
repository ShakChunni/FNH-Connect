import { ClinicalSectionHeading } from "@/components/ui/ClinicalFormPieces";
import React from "react";
import { Stethoscope } from "lucide-react";
import MarriageFertility from "./MarriageFertility";
import ObstetricHistory from "./ObstetricHistory";
import PhysicalMeasurements from "./PhysicalMeasurements";
import BloodPressure from "./BloodPressure";
import MedicalHistory from "./MedicalHistory";
import CurrentVisit from "./CurrentVisit";
import TreatmentPlan from "./TreatmentPlan";

const MedicalInformation: React.FC = () => {
  return (
    <div id="medical" className="mb-4 sm:mb-4 md:mb-2">
      <ClinicalSectionHeading icon={Stethoscope} title="Medical Information" description="Fertility and medical history details" />

      <MarriageFertility />
      <ObstetricHistory />
      <PhysicalMeasurements />
      <BloodPressure />
      <MedicalHistory />
      <CurrentVisit />
      <TreatmentPlan />
    </div>
  );
};

export default React.memo(MedicalInformation);
