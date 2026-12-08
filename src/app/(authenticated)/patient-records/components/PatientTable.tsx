"use client";

import React, { useState, useMemo } from "react";
import { Phone, MapPin, Calendar, Edit3, Users, Search } from "lucide-react";
import { useHorizontalDragScroll } from "@/hooks/useHorizontalDragScroll";
import type { PatientData } from "../types";
import PatientOverview from "./PatientOverview/PatientOverview";

interface PatientTableProps {
  tableData: PatientData[];
  isLoading?: boolean;
  onEdit: (patient: PatientData) => void;
  startIndex?: number; // For server-side pagination row numbering
}

type SortKey = "fullName" | "phoneNumber" | "gender" | "createdAt" | "id";
type SortOrder = "asc" | "desc";

const formatDate = (date: Date | string | null): string => {
  if (!date) return "—";
  const d = new Date(date);
  return d.toLocaleDateString("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const FIRST_COL_WIDTH = "w-[60px] min-w-[60px]";
const SECOND_COL_WIDTH = "w-[100px] min-w-[100px]";
const THIRD_COL_WIDTH = "w-[250px] min-w-[250px]";

const EDIT_BUTTON_CLASS =
  "inline-flex h-9 items-center gap-1.5 px-3 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors text-xs font-semibold cursor-pointer";

const TableSkeleton: React.FC = () => (
  <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
    <div className="md:hidden divide-y divide-slate-100">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="space-y-3 p-4 animate-pulse">
          <div className="h-4 w-36 bg-slate-200 rounded" />
          <div className="h-3 w-24 bg-slate-100 rounded" />
          <div className="h-3 w-44 bg-slate-100 rounded" />
        </div>
      ))}
    </div>
    <div className="hidden md:block overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="bg-fnh-navy text-white">
            <th className={`px-4 py-4 text-xs font-semibold uppercase tracking-wide ${FIRST_COL_WIDTH}`}>#</th>
            <th
              className={`px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide ${SECOND_COL_WIDTH}`}
            >
              ID
            </th>
            <th
              className={`px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide ${THIRD_COL_WIDTH}`}
            >
              Patient
            </th>
            <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide hidden sm:table-cell min-w-[150px]">
              Phone
            </th>
            <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide hidden md:table-cell">
              Gender
            </th>
            <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide hidden lg:table-cell">
              Address
            </th>
            <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide hidden lg:table-cell">
              DOB
            </th>
            <th className="px-4 py-4 text-center text-xs font-semibold uppercase tracking-wide w-24">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 15 }).map((_, i) => (
            <tr key={i} className="border-b border-slate-100 animate-pulse">
              <td className="px-4 py-4">
                <div className="h-4 w-4 bg-slate-200 rounded mx-auto" />
              </td>
              <td className="px-4 py-4">
                <div className="h-4 w-12 bg-slate-200 rounded" />
              </td>
              <td className="px-4 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-200" />
                  <div className="space-y-2">
                    <div className="h-4 w-32 bg-slate-200 rounded" />
                    <div className="h-3 w-24 bg-slate-100 rounded" />
                  </div>
                </div>
              </td>
              <td className="px-4 py-4 hidden sm:table-cell">
                <div className="h-4 w-24 bg-slate-200 rounded" />
              </td>
              <td className="px-4 py-4 hidden md:table-cell">
                <div className="h-6 w-16 bg-slate-200 rounded-full" />
              </td>
              <td className="px-4 py-4 hidden lg:table-cell">
                <div className="h-4 w-36 bg-slate-200 rounded" />
              </td>
              <td className="px-4 py-4 hidden lg:table-cell">
                <div className="h-4 w-20 bg-slate-200 rounded" />
              </td>
              <td className="px-4 py-4">
                <div className="h-8 w-16 bg-slate-200 rounded mx-auto" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

export const PatientTable: React.FC<PatientTableProps> = ({
  tableData,
  isLoading = false,
  onEdit,
  startIndex,
}) => {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [selectedPatient, setSelectedPatient] = useState<PatientData | null>(
    null,
  );
  const [isOverviewOpen, setIsOverviewOpen] = useState(false);

  // Horizontal drag-to-scroll for better UX
  const dragScroll = useHorizontalDragScroll<HTMLDivElement>();

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortOrder("asc");
    }
  };

  const sortedData = useMemo(() => {
    if (!sortKey) return tableData;

    return [...tableData].sort((a, b) => {
      let aVal: string | number | Date | null = null;
      let bVal: string | number | Date | null = null;

      switch (sortKey) {
        case "id":
          aVal = a.id;
          bVal = b.id;
          break;
        case "fullName":
          aVal = a.fullName.toLowerCase();
          bVal = b.fullName.toLowerCase();
          break;
        case "phoneNumber":
          aVal = a.phoneNumber || "";
          bVal = b.phoneNumber || "";
          break;
        case "gender":
          aVal = a.gender.toLowerCase();
          bVal = b.gender.toLowerCase();
          break;
        case "createdAt":
          aVal = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          bVal = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          break;
      }

      if (aVal === null || bVal === null) return 0;
      if (aVal < bVal) return sortOrder === "asc" ? -1 : 1;
      if (aVal > bVal) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [tableData, sortKey, sortOrder]);

  const paginatedData = sortedData;

  const handlePatientClick = (patient: PatientData) => {
    setSelectedPatient(patient);
    setIsOverviewOpen(true);
  };

  const getHeaderClasses = (index: number, sortableKey?: SortKey) => {
    const baseClasses = `
      px-2 py-3 sm:px-4 sm:py-4 text-left text-xs
      font-semibold text-white uppercase tracking-wide
      bg-fnh-navy transition-colors
      ${sortableKey ? "cursor-pointer hover:bg-fnh-navy-dark" : ""}
    `;

    if (index === 0)
      return `${baseClasses} ${FIRST_COL_WIDTH} lg:sticky lg:left-0 lg:z-30 lg:bg-fnh-navy`;
    if (index === 1)
      return `${baseClasses} ${SECOND_COL_WIDTH} lg:sticky lg:left-[60px] lg:z-30 lg:bg-fnh-navy`;
    if (index === 2)
      return `${baseClasses} ${THIRD_COL_WIDTH} lg:sticky lg:left-[160px] lg:z-30 lg:bg-fnh-navy`;

    return baseClasses;
  };

  const getCellClasses = (index: number) => {
    const baseClasses =
      "px-2 py-3 sm:px-4 sm:py-4 transition-colors group-hover:bg-slate-50 text-xs";
    if (index === 0)
      return `${baseClasses} ${FIRST_COL_WIDTH} lg:sticky lg:left-0 lg:z-10 lg:bg-white group-hover:lg:bg-slate-50 font-mono font-semibold text-slate-500 text-center`;
    if (index === 1)
      return `${baseClasses} ${SECOND_COL_WIDTH} lg:sticky lg:left-[60px] lg:z-10 lg:bg-white group-hover:lg:bg-slate-50 font-mono font-semibold tabular-nums text-fnh-blue`;
    if (index === 2)
      return `${baseClasses} ${THIRD_COL_WIDTH} lg:sticky lg:left-[160px] lg:z-10 lg:bg-white group-hover:lg:bg-slate-50`;
    return baseClasses;
  };

  if (isLoading) return <TableSkeleton />;

  if (tableData.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-12 text-center">
        <Users className="w-16 h-16 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-fnh-navy-dark mb-2">
          No Patients Found
        </h3>
        <p className="text-slate-500 text-sm">
          Try adjusting your search criteria or check back later.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        {/* Phone: card list with every field. The table below is md and up. */}
        <div className="md:hidden divide-y divide-slate-100">
          {paginatedData.map((patient) => (
            <div
              key={patient.id}
              className="space-y-3 p-4 cursor-pointer hover:bg-slate-50 transition-colors"
              onClick={() => handlePatientClick(patient)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      patient.gender === "Female"
                        ? "bg-pink-50 text-pink-500"
                        : "bg-blue-50 text-blue-500"
                    }`}
                  >
                    <span className="font-semibold text-xs">
                      {patient.firstName.charAt(0)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">
                      {patient.fullName}
                    </p>
                    {patient.guardianName && (
                      <p className="text-xs text-slate-500 font-medium truncate">
                        G: {patient.guardianName}
                      </p>
                    )}
                  </div>
                </div>
                <span className="shrink-0 font-mono font-semibold text-xs text-fnh-blue tabular-nums">
                  #{patient.id.toString().padStart(4, "0")}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                <div>
                  <dt className="font-semibold text-slate-500">Phone</dt>
                  <dd className="mt-0.5 font-medium text-slate-700">
                    {patient.phoneNumber || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-500">Gender</dt>
                  <dd className="mt-0.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${
                        patient.gender === "Female"
                          ? "bg-pink-50 text-pink-600"
                          : "bg-blue-50 text-blue-600"
                      }`}
                    >
                      {patient.gender}
                    </span>
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="font-semibold text-slate-500">Address</dt>
                  <dd className="mt-0.5 break-words text-slate-700">
                    {patient.address || "—"}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="font-semibold text-slate-500">DOB</dt>
                  <dd className="mt-0.5 text-slate-700">
                    {formatDate(patient.dateOfBirth)}
                  </dd>
                </div>
              </dl>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(patient);
                  }}
                  className={EDIT_BUTTON_CLASS}
                >
                  <Edit3 className="w-3" />
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>

        <div
          className="hidden md:block overflow-x-auto overflow-y-auto w-full"
          style={{ maxHeight: "600px" }}
          ref={dragScroll.ref}
          onMouseDown={dragScroll.onMouseDown}
          onMouseUp={dragScroll.onMouseUp}
          onMouseMove={dragScroll.onMouseMove}
          onMouseLeave={dragScroll.onMouseLeave}
        >
          <table className="min-w-full divide-y divide-slate-200 border-separate border-spacing-0">
            <thead className="bg-fnh-navy sticky top-0 z-20">
              <tr>
                <th className={getHeaderClasses(0)}>#</th>
                <th
                  className={getHeaderClasses(1, "id")}
                  onClick={() => handleSort("id")}
                >
                  <div className="flex items-center gap-2">
                    ID
                    {sortKey === "id" && (
                      <span className="text-fnh-yellow font-bold">
                        {sortOrder === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  className={getHeaderClasses(2, "fullName")}
                  onClick={() => handleSort("fullName")}
                >
                  <div className="flex items-center gap-2">
                    Patient
                    {sortKey === "fullName" && (
                      <span className="text-fnh-yellow font-bold">
                        {sortOrder === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  className={`${getHeaderClasses(
                    3,
                    "phoneNumber",
                  )} hidden sm:table-cell min-w-[150px]`}
                  onClick={() => handleSort("phoneNumber")}
                >
                  <div className="flex items-center gap-2">
                    Phone
                    {sortKey === "phoneNumber" && (
                      <span className="text-fnh-yellow font-bold">
                        {sortOrder === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  className={`${getHeaderClasses(
                    4,
                    "gender",
                  )} hidden md:table-cell min-w-[120px]`}
                  onClick={() => handleSort("gender")}
                >
                  <div className="flex items-center gap-2">
                    Gender
                    {sortKey === "gender" && (
                      <span className="text-fnh-yellow font-bold">
                        {sortOrder === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  className={`${getHeaderClasses(
                    5,
                  )} hidden lg:table-cell min-w-[200px]`}
                >
                  Address
                </th>
                <th
                  className={`${getHeaderClasses(
                    6,
                  )} hidden lg:table-cell min-w-[150px]`}
                >
                  DOB
                </th>
                <th className={`${getHeaderClasses(7)} text-center z-10 w-24`}>
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-100">
              {paginatedData.map((patient, index) => (
                <tr
                  key={patient.id}
                  className="group hover:bg-slate-50 transition-colors cursor-pointer"
                  onClick={() => handlePatientClick(patient)}
                >
                  <td className={getCellClasses(0)}>
                    {startIndex ? startIndex + index : index + 1}
                  </td>
                  <td className={getCellClasses(1)}>
                    #{patient.id.toString().padStart(4, "0")}
                  </td>
                  <td className={getCellClasses(2)}>
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          patient.gender === "Female"
                            ? "bg-pink-50 text-pink-500"
                            : "bg-blue-50 text-blue-500"
                        }`}
                      >
                        <span className="font-semibold text-xs">
                          {patient.firstName.charAt(0)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate group-hover:text-fnh-blue transition-colors">
                          {patient.fullName}
                        </p>
                        {patient.guardianName && (
                          <p className="text-xs text-slate-500 font-medium truncate">
                            G: {patient.guardianName}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className={`${getCellClasses(3)} hidden sm:table-cell`}>
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                      <Phone className="w-3.5 h-3.5 text-slate-300" />
                      {patient.phoneNumber || "—"}
                    </div>
                  </td>
                  <td className={`${getCellClasses(4)} hidden md:table-cell`}>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${
                        patient.gender === "Female"
                          ? "bg-pink-50 text-pink-600"
                          : "bg-blue-50 text-blue-600"
                      }`}
                    >
                      {patient.gender}
                    </span>
                  </td>
                  <td className={`${getCellClasses(5)} hidden lg:table-cell`}>
                    <div className="flex items-center gap-2 text-xs text-slate-500 max-w-[200px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      <span className="truncate">{patient.address || "—"}</span>
                    </div>
                  </td>
                  <td className={`${getCellClasses(6)} hidden lg:table-cell`}>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Calendar className="w-3.5 h-3.5 text-slate-300" />
                      {formatDate(patient.dateOfBirth)}
                    </div>
                  </td>
                  <td className={`${getCellClasses(7)} text-center`}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(patient);
                      }}
                      className={EDIT_BUTTON_CLASS}
                    >
                      <Edit3 className="w-3" />
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PatientOverview
        isOpen={isOverviewOpen}
        onClose={() => setIsOverviewOpen(false)}
        patient={selectedPatient}
        onEdit={onEdit}
      />
    </>
  );
};

export default PatientTable;
