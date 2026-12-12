"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ClientPortal } from "@/components/ui/ClientPortal";

// Modular Components
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/pagination/Pagination";
import {
  PatientRecordsSearch,
  PatientTable,
  EditPatientModal,
} from "./components";

// Types and Hooks
import type { PatientData, PatientFilters } from "./types";
import { useFetchPatients } from "./hooks";
import {
  usePatientModals,
  usePatientActions,
  usePagination,
  useFilters,
} from "./stores";
import { parseDateOfBirth } from "@/lib/dateOfBirth";

const PatientRecordsPage = React.memo(() => {
  // Zustand store selectors
  const modals = usePatientModals();
  const actions = usePatientActions();
  const pagination = usePagination();
  const filters = useFilters();

  // Map pagination and filters to hook filters format
  const hookFilters: PatientFilters = useMemo(
    () => ({
      page: pagination.page,
      limit: pagination.limit,
      search: filters.search.length >= 2 ? filters.search : undefined,
    }),
    [pagination.page, pagination.limit, filters.search],
  );

  const {
    data: result,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    refetch,
  } = useFetchPatients(hookFilters);
  const isInitialLoading = isLoading && !result;
  const isUpdating = isPlaceholderData && isFetching;

  // Handle edit patient
  const handleOpenEditPopup = useCallback(
    (patient: PatientData) => {
      actions.openEditModal(patient);
    },
    [actions],
  );

  // Normalize patient data (ensure dates are Date objects)
  const normalizedPatientData = useMemo(() => {
    if (!result?.data) return [];
    return result.data.map((p) => ({
      ...p,
      dateOfBirth: parseDateOfBirth(p.dateOfBirth),
      guardianDOB: parseDateOfBirth(p.guardianDOB),
      guardianGender: p.guardianGender || null,
      createdByName: p.createdByName || null,
      lastEditedByName: p.lastEditedByName || null,
      lastEditedAt: p.lastEditedAt ? new Date(p.lastEditedAt) : null,
      createdAt: p.createdAt ? new Date(p.createdAt) : undefined,
      updatedAt: p.updatedAt ? new Date(p.updatedAt) : undefined,
    }));
  }, [result?.data]);

  // Pagination handlers
  const handlePageChange = useCallback(
    (page: number) => {
      actions.setPage(page);
    },
    [actions],
  );

  const handlePrevPage = useCallback(() => {
    if (pagination.page > 1) {
      actions.setPage(pagination.page - 1);
    }
  }, [actions, pagination.page]);

  const handleNextPage = useCallback(() => {
    if (result && pagination.page < result.totalPages) {
      actions.setPage(pagination.page + 1);
    }
  }, [actions, pagination.page, result]);

  // Calculate pagination indices
  const startIndex = useMemo(() => {
    return (pagination.page - 1) * pagination.limit + 1;
  }, [pagination.page, pagination.limit]);

  const endIndex = useMemo(() => {
    if (!result) return 0;
    return Math.min(pagination.page * pagination.limit, result.total);
  }, [pagination.page, pagination.limit, result]);

  return (
    <div className="min-h-screen bg-fnh-porcelain pb-2 sm:pb-3 lg:pb-4 w-full overflow-x-hidden">
      <div className="mx-auto w-full max-w-full px-3 sm:px-4 lg:px-6 pt-16 sm:pt-12 lg:pt-2">
        <div className="space-y-4 sm:space-y-5 lg:space-y-6 w-full">
          {/* Page Header */}
          <div className="px-1 sm:px-2 lg:px-4 pb-4 lg:pb-8">
            <PageHeader
              title="Patient Records"
              subtitle="View and manage all patient information"
            />
          </div>

          {/* Search Bar */}
          <div className="px-1 sm:px-2 lg:px-4 pb-2 sm:pb-4 lg:pb-6">
            <PatientRecordsSearch
              disabled={isInitialLoading}
              recordCount={result?.total || 0}
            />
          </div>

          {/* Patient Table */}
          <div className="px-1 sm:px-2 lg:px-4">
            {isError && !result ? (
              <div
                role="alert"
                className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 text-center"
              >
                <p className="text-sm font-medium text-red-700">
                  Could not load patient records.
                </p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="mt-3 inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Try again
                </button>
              </div>
            ) : (
              <div
                className={`transition-opacity duration-150 ${
                  isUpdating ? "opacity-65" : "opacity-100"
                }`}
              >
                <PatientTable
                  tableData={normalizedPatientData}
                  isLoading={isInitialLoading}
                  onEdit={handleOpenEditPopup}
                  startIndex={startIndex}
                />
              </div>
            )}

            {/* Server-Side Pagination */}
            {!isInitialLoading && result && result.totalPages > 1 && (
              <div className="mt-4">
                <Pagination
                  currentPage={pagination.page}
                  totalPages={result.totalPages}
                  totalResults={result.total}
                  startIndex={startIndex}
                  endIndex={endIndex}
                  onPageChange={handlePageChange}
                  onPrev={handlePrevPage}
                  onNext={handleNextPage}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Patient Modal Portal */}
      {(modals.isEditOpen || modals.isEditClosing) &&
        modals.selectedPatient && (
          <ClientPortal>
            <EditPatientModal
              isOpen={modals.isEditOpen && !modals.isEditClosing}
              onClose={actions.closeEditModal}
              patientData={modals.selectedPatient}
            />
          </ClientPortal>
        )}
    </div>
  );
});

PatientRecordsPage.displayName = "PatientRecordsPage";

export default PatientRecordsPage;
