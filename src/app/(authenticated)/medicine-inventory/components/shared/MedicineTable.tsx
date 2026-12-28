/**
 * Medicine Table Component
 * Displays all medicines with stock levels and group info
 */

"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Layers, List, Pill } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Pagination } from "@/components/pagination/Pagination";
import { useFetchMedicines } from "../../hooks";
import { useMedicineFilterStore, useUIStore } from "../../stores";
import type { Medicine } from "../../types";
import {
  getMedicineDisplayName,
  getMedicineGenericSubtitle,
} from "../../utils/medicineDisplay";

const MedicineTable: React.FC = () => {
  const { filters, setFilter } = useMedicineFilterStore();
  const { openModal } = useUIStore();
  const { data, isLoading, isFetching, isPlaceholderData, isError, error, refetch } = useFetchMedicines(filters);
  const isInitialLoading = isLoading && !data;
  const isUpdating = isPlaceholderData && isFetching;
  const [viewMode, setViewMode] = useState<"grouped" | "list">("grouped");

  const fetchedMedicines = data?.data;
  const medicines = useMemo(() => fetchedMedicines ?? [], [fetchedMedicines]);
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 1;
  const currentPage = data?.currentPage || filters.page || 1;
  const limit = data?.limit || filters.limit || 20;
  const startIndex = total === 0 ? 0 : (currentPage - 1) * limit + 1;
  const endIndex = Math.min(currentPage * limit, total);

  const groupedMedicines = useMemo(() => {
    const groups = new Map<
      number,
      { groupId: number; name: string; medicines: Medicine[] }
    >();

    medicines.forEach((medicine) => {
      const groupId = medicine.group?.id || 0;
      const name = medicine.group?.name || "Unknown Group";
      const existing = groups.get(groupId);

      if (existing) {
        existing.medicines.push(medicine);
        return;
      }

      groups.set(groupId, {
        groupId,
        name,
        medicines: [medicine],
      });
    });

    return [...groups.values()].sort((left, right) =>
      left.name.localeCompare(right.name),
    );
  }, [medicines]);

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("en-BD").format(num);
  };

  if (isInitialLoading) {
    return (
      <div className={`clinic-panel overflow-hidden transition-opacity duration-150 ${isUpdating ? "opacity-65" : "opacity-100"}`}>
        <div className="px-6 py-3 bg-slate-50/50 border-b border-slate-100">
          <div className="h-3 w-24 bg-slate-100 rounded animate-pulse" />
        </div>
        <div className="hidden md:flex px-6 py-3 gap-6 border-b border-slate-100">
          <div className="h-3 w-28 bg-slate-100 rounded animate-pulse" />
          <div className="h-3 w-16 bg-slate-100 rounded animate-pulse" />
          <div className="h-3 w-16 bg-slate-100 rounded animate-pulse" />
          <div className="h-3 w-14 bg-slate-100 rounded animate-pulse" />
          <div className="h-3 w-10 bg-slate-100 rounded animate-pulse ml-auto" />
          <div className="h-3 w-14 bg-slate-100 rounded animate-pulse" />
        </div>
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center px-6 py-3.5 gap-4 border-b border-slate-50"
          >
            <div className="space-y-1 flex-1">
              <div className="h-4 w-36 bg-slate-100 rounded animate-pulse" />
              <div className="h-3 w-20 bg-slate-50 rounded animate-pulse" />
            </div>
            <div className="h-5 w-20 bg-blue-50 rounded-lg animate-pulse" />
            <div className="h-4 w-14 bg-slate-100 rounded animate-pulse hidden md:block" />
            <div className="h-4 w-14 bg-slate-100 rounded animate-pulse hidden md:block" />
            <div className="h-4 w-10 bg-slate-100 rounded animate-pulse" />
            <div className="h-5 w-16 bg-emerald-50 rounded-lg animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (isError && !data) {
    return (
      <div
        role="alert"
        className="bg-white rounded-2xl border border-red-100 shadow-sm p-8 text-center"
      >
        <p className="text-sm font-medium text-red-700">
          {error instanceof Error ? error.message : "Failed to load medicines"}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          Try again
        </button>
      </div>
    );
  }

  if (medicines.length === 0) {
    return (
      <div className="clinic-panel p-8 text-center">
        <div className="w-14 h-14 bg-clinic-soft text-clinic-ink ring-1 ring-inset ring-clinic-line rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Pill className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-slate-900 mb-1">
          No Medicines Found
        </h3>
        <p className="text-sm text-slate-500">
          {filters.search
            ? "No medicines match your search criteria."
            : 'No medicines have been added yet. Click "Add Medicine" to get started.'}
        </p>
      </div>
    );
  }

  const renderDesktopTable = (rows: Medicine[]) => (
    <div className="hidden md:block overflow-x-auto">
      <table className="clinic-table w-full">
        <thead>
          <tr className="bg-fnh-navy text-white">
            <th className="text-left whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide">
              Medicine Name
            </th>
            <th className="text-left whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide">
              Group
            </th>
            <th className="text-left whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide">
              Strength
            </th>
            <th className="text-left whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide">
              Form
            </th>
            <th className="text-right whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide">
              Stock
            </th>
            <th className="text-center whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {rows.map((medicine) => {
            const isLowStock =
              medicine.currentStock <= medicine.lowStockThreshold;
            const groupName = medicine.group?.name || "Unknown Group";

            return (
              <tr
                key={medicine.id}
                className="hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() => openModal("editMedicine", { medicine })}
              >
                <td className="px-4 py-3.5">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {getMedicineDisplayName(medicine)}
                    </p>
                    {getMedicineGenericSubtitle(medicine) && (
                      <p className="text-xs text-slate-500">
                        Generic: {getMedicineGenericSubtitle(medicine)}
                      </p>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      openModal("editGroup", {
                        groupId: medicine.group?.id,
                        groupName,
                      });
                    }}
                    className="inline-flex px-2 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    {groupName}
                  </button>
                </td>
                <td className="px-4 py-3.5 text-sm text-slate-600">
                  {medicine.strength || "—"}
                </td>
                <td className="px-4 py-3.5 text-sm text-slate-600">
                  {medicine.dosageForm || "—"}
                </td>
                <td className="px-4 py-3.5 text-right">
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      isLowStock ? "text-red-700" : "text-slate-900"
                    }`}
                  >
                    {formatNumber(medicine.currentStock)}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-center">
                  {isLowStock ? (
                    <StatusBadge
                      status="Low Stock"
                      label={
                        <span className="inline-flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Low
                        </span>
                      }
                    />
                  ) : (
                    <StatusBadge status="In Stock" />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderMobileCards = (rows: Medicine[]) => (
    <div className="md:hidden divide-y divide-slate-100">
      {rows.map((medicine) => {
        const isLowStock =
          medicine.currentStock <= medicine.lowStockThreshold;
        const groupName = medicine.group?.name || "Unknown Group";

        return (
          <div
            key={medicine.id}
            className="p-4 space-y-2 cursor-pointer hover:bg-slate-50 transition-colors"
            onClick={() => openModal("editMedicine", { medicine })}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {getMedicineDisplayName(medicine)}
                </p>
                {getMedicineGenericSubtitle(medicine) && (
                  <p className="text-xs text-slate-500">
                    Generic: {getMedicineGenericSubtitle(medicine)}
                  </p>
                )}
              </div>
              {isLowStock ? (
                <StatusBadge
                  status="Low Stock"
                  className="shrink-0"
                  label={
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      Low
                    </span>
                  }
                />
              ) : (
                <StatusBadge status="In Stock" className="shrink-0" />
              )}
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-slate-600">
              <span>
                <span className="font-semibold text-slate-500">Group:</span>{" "}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    openModal("editGroup", {
                      groupId: medicine.group?.id,
                      groupName,
                    });
                  }}
                  className="text-blue-700 hover:text-blue-800 font-semibold cursor-pointer"
                >
                  {groupName}
                </button>
              </span>
              {medicine.strength && (
                <span>
                  <span className="font-semibold text-slate-500">Strength:</span>{" "}
                  {medicine.strength}
                </span>
              )}
              <span>
                <span className="font-semibold text-slate-500">Stock:</span>{" "}
                <span className={`font-bold tabular-nums ${isLowStock ? "text-red-700" : ""}`}>
                  {formatNumber(medicine.currentStock)}
                </span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <div className={`clinic-panel overflow-hidden transition-opacity duration-150 ${isUpdating ? "opacity-65" : "opacity-100"}`}>
        {/* Table Header */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50/50 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {formatNumber(total)} medicine{total !== 1 ? "s" : ""}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {viewMode === "grouped"
                ? `${groupedMedicines.length} group${groupedMedicines.length !== 1 ? "s" : ""} on this page`
                : "List view"}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 self-start sm:self-auto p-1 bg-white rounded-xl border border-clinic-line shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode("grouped")}
              aria-pressed={viewMode === "grouped"}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === "grouped"
                  ? "bg-clinic text-white shadow-2xs"
                  : "text-slate-600 hover:bg-clinic-soft hover:text-clinic-ink"
              }`}
              title="Group-wise view"
            >
              <Layers className="w-3.5 h-3.5" />
              Groups
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === "list"
                  ? "bg-clinic text-white shadow-2xs"
                  : "text-slate-600 hover:bg-clinic-soft hover:text-clinic-ink"
              }`}
              title="List view"
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
          </div>
        </div>

        {viewMode === "grouped" ? (
          <div className="divide-y divide-slate-100">
            {groupedMedicines.map((group) => {
              const lowStockCount = group.medicines.filter(
                (medicine) =>
                  medicine.currentStock <= medicine.lowStockThreshold,
              ).length;
              const totalStock = group.medicines.reduce(
                (sum, medicine) => sum + medicine.currentStock,
                0,
              );

              return (
                <section key={`${group.groupId}-${group.name}`}>
                  <div className="px-4 sm:px-6 py-3 bg-clinic-soft/75 border-y border-clinic-line/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Layers className="w-4 h-4 text-clinic shrink-0" />
                      <button
                        type="button"
                        onClick={() =>
                          openModal("editGroup", {
                            groupId: group.groupId,
                            groupName: group.name,
                          })
                        }
                        className="truncate text-sm font-semibold text-clinic-ink hover:underline underline-offset-2"
                      >
                        {group.name}
                      </button>
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-white text-xs font-semibold text-clinic-ink border border-clinic-line tabular-nums">
                        {group.medicines.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
                      <span>Total stock: {formatNumber(totalStock)}</span>
                      {lowStockCount > 0 && (
                        <span className="text-amber-700">
                          {lowStockCount} low stock
                        </span>
                      )}
                    </div>
                  </div>
                  {renderDesktopTable(group.medicines)}
                  {renderMobileCards(group.medicines)}
                </section>
              );
            })}
          </div>
        ) : (
          <>
            {renderDesktopTable(medicines)}
            {renderMobileCards(medicines)}
          </>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-4 clinic-panel">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalResults={total}
            startIndex={startIndex}
            endIndex={endIndex}
            onPageChange={(page) => setFilter("page", page)}
            onPrev={() => setFilter("page", Math.max(1, currentPage - 1))}
            onNext={() =>
              setFilter("page", Math.min(totalPages, currentPage + 1))
            }
          />
        </div>
      )}
    </>
  );
};

export default MedicineTable;
