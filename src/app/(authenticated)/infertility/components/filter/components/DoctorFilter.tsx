"use client";

import React, { useMemo } from "react";
import { User } from "lucide-react";
import { ClinicSelect } from "@/components/ui/ClinicSelect";
import { useFetchDoctors } from "../../../hooks/useFetchDoctors";
import { useInfertilityTestFilterStore } from "../../../stores/testFilterStore";

export const DoctorFilter: React.FC = () => {
  const { data: doctors, isLoading } = useFetchDoctors();
  const orderedById = useInfertilityTestFilterStore((state) => state.filters.orderedById);
  const setOrderedById = useInfertilityTestFilterStore((state) => state.setOrderedById);

  const options = useMemo(
    () => [
      { value: 0, label: "All Doctors" },
      ...(doctors ?? []).map((doctor) => ({
        value: doctor.id,
        label: doctor.fullName,
      })),
    ],
    [doctors],
  );

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <User aria-hidden className="size-3.5 text-clinic" />
        Ordered By (Doctor)
      </label>
      <div className="[&>div]:block [&>div]:w-full">
        <ClinicSelect
          value={orderedById ?? 0}
          options={options}
          onChange={(value) => setOrderedById(value === 0 ? null : value)}
          disabled={isLoading}
          ariaLabel="Ordered by doctor"
          dropdownClassName="min-w-[240px]"
        />
      </div>
    </div>
  );
};
