"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TableTitle } from "@/components/ui/TableParts";
import { motion } from "framer-motion";
import { ClientPortal } from "@/components/ui/ClientPortal";
import { SPRING } from "@/lib/motion";

// Modular Components
import { PageHeader } from "@/components/ui/PageHeader";
import { ClipboardList, FlaskConical } from "lucide-react";
import { Pagination } from "@/components/pagination/Pagination";
import AddNewDataInfertility from "./components/AddNewData/AddNewDataInfertility";
import EditDataInfertility from "./components/EditData/EditDataInfertility";
import { EditInvestigationModal } from "./components/EditData/EditInvestigationModal";
import OrderInvestigationModal from "./components/OrderInvestigationModal";
import PatientTable from "./components/PatientTable/PatientTable";
import { NewPatientButton } from "./components/NewPatientButton";
import { InfertilityCashTrackerWidget } from "./components/InfertilityCashTrackerWidget";
import InfertilitySearch from "./components/InfertilitySearch";
import {
  Filters,
  PatientFilters,
  ExportActionBar,
} from "./components/filter";

import InvestigationsTable from "./components/InvestigationsTable/InvestigationsTable";
import { useFetchInfertilityTests } from "./hooks/useFetchInfertilityTests";

// Types and Hooks
import { InfertilityPatientData, InfertilityTestData } from "./types";
import {
  useFetchInfertilityData,
  useUpdateInfertilityPatientStatus,
} from "./hooks";
import type { InfertilityFilters, InfertilityTestFilters } from "./types";
import { normalizePatientData } from "../../../components/form-sections/utils/dataUtils";
import {
  useInfertilityModals,
  useInfertilityActions,
  usePagination,
  useFilterActions,
  useFilterValues,
  useInfertilityFilterStore,
  useInfertilityTestFilterValues,
  useInfertilityTestFilterStore,
} from "./stores";
import { buildBDTQueryDateRange } from "@/lib/timezone";

const InfertilityManagement = React.memo(() => {
  const [activeTab, setActiveTab] = useState<"patients" | "investigations">("patients");
  const [selectedInvestigation, setSelectedInvestigation] = useState<InfertilityTestData | null>(null);
  const [isEditInvestigationOpen, setIsEditInvestigationOpen] = useState(false);
  const [selectedPatientForInvestigation, setSelectedPatientForInvestigation] =
    useState<InfertilityPatientData | null>(null);
  const [isOrderInvestigationOpen, setIsOrderInvestigationOpen] =
    useState(false);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Patient Store selectors
  const modals = useInfertilityModals();
  const actions = useInfertilityActions();
  const patientPagination = usePagination();
  const patientFilterActions = useFilterActions();
  const patientFilterValues = useFilterValues();
  const closePatientFilterPanel = useInfertilityFilterStore(
    (state) => state.closeFilterPanel,
  );

  // Investigation Store selectors
  const investigationFilters = useInfertilityTestFilterValues();
  const setInvestigationPage = useInfertilityTestFilterStore(
    (state) => state.setPage
  );
  const closeInvestigationFilterPanel = useInfertilityTestFilterStore(
    (state) => state.closeFilterPanel,
  );

  const handleTabChange = useCallback(
    (tab: "patients" | "investigations") => {
      closePatientFilterPanel();
      closeInvestigationFilterPanel();
      setActiveTab(tab);
    },
    [closeInvestigationFilterPanel, closePatientFilterPanel],
  );

  // Patient Filters for hook
  const patientHookFilters: InfertilityFilters = useMemo(() => {
    const dateRangeParams = buildBDTQueryDateRange(
      patientFilterValues.startDate,
      patientFilterValues.endDate
    );

    return {
      page: patientPagination.page,
      limit: patientPagination.limit,
      search: patientFilterValues.search.length >= 2 ? patientFilterValues.search : undefined,
      testNames:
        patientFilterValues.testNames.length > 0
          ? patientFilterValues.testNames
          : undefined,
      ...dateRangeParams,
    };
  }, [patientPagination.page, patientPagination.limit, patientFilterValues]);

  // Investigation Filters for hook
  const investigationHookFilters: InfertilityTestFilters = useMemo(() => {
    const dateRangeParams = buildBDTQueryDateRange(
      investigationFilters.startDate,
      investigationFilters.endDate
    );

    return {
      page: investigationFilters.page,
      limit: investigationFilters.limit,
      search: investigationFilters.search,
      ...dateRangeParams,
      status: investigationFilters.status,
      orderedById: investigationFilters.orderedById || undefined,
      doneById: investigationFilters.doneById || undefined,
      testNames: investigationFilters.testNames,
    };
  }, [investigationFilters]);

  // Fetching data
  const {
    data: patientResult,
    isLoading: isPatientsLoading,
    isFetching: isPatientsFetching,
    isPlaceholderData: isPatientsPlaceholder,
    isError: isPatientsError,
    refetch: refetchPatients,
  } = useFetchInfertilityData(patientHookFilters);
  const {
    data: testsResult,
    isLoading: isTestsLoading,
    isFetching: isTestsFetching,
    isPlaceholderData: isTestsPlaceholder,
    isError: isTestsError,
    refetch: refetchTests,
  } = useFetchInfertilityTests(investigationHookFilters);
  const { updateStatus: updatePatientStatus, isUpdating: isUpdatingPatientStatus } =
    useUpdateInfertilityPatientStatus();

  const isPatientsInitialLoading = isPatientsLoading && !patientResult;
  const isTestsInitialLoading = isTestsLoading && !testsResult;
  const isActiveTabUpdating =
    activeTab === "patients"
      ? isPatientsPlaceholder && isPatientsFetching
      : isTestsPlaceholder && isTestsFetching;

  const totalRecords = activeTab === "patients" ? (patientResult?.total || 0) : (testsResult?.total || 0);
  const totalPages = activeTab === "patients" ? (patientResult?.totalPages || 0) : (testsResult?.totalPages || 0);
  const currentPage = activeTab === "patients" ? patientPagination.page : investigationFilters.page;
  const currentLimit = activeTab === "patients" ? patientPagination.limit : investigationFilters.limit;

  const handlePageChange = useCallback(
    (page: number) => {
      if (activeTab === "patients") {
        patientFilterActions.setPage(page);
      } else {
        setInvestigationPage(page);
      }
    },
    [activeTab, patientFilterActions, setInvestigationPage]
  );

  // Normalize patient data
  const normalizedPatientData = useMemo(
    () => normalizePatientData(patientResult?.data ?? []),
    [patientResult?.data]
  );

  // Calculate pagination indices
  const startIndex = useMemo(() => {
    return totalRecords > 0 ? (currentPage - 1) * currentLimit + 1 : 0;
  }, [currentPage, currentLimit, totalRecords]);

  const endIndex = useMemo(() => {
    return Math.min(currentPage * currentLimit, totalRecords);
  }, [currentPage, currentLimit, totalRecords]);

  const handleEditInvestigation = useCallback((test: InfertilityTestData) => {
    setSelectedInvestigation(test);
    setIsEditInvestigationOpen(true);
  }, []);

  const handleOrderInvestigation = useCallback(
    (patient: InfertilityPatientData) => {
      setSelectedPatientForInvestigation(patient);
      setIsOrderInvestigationOpen(true);
    },
    []
  );

  const handleOpenInvestigationFromEdit = useCallback(
    (patient: InfertilityPatientData) => {
      actions.closeEditModal();
      setSelectedPatientForInvestigation(patient);

      window.setTimeout(() => {
        setIsOrderInvestigationOpen(true);
      }, 320);
    },
    [actions]
  );

  const handleSetAdmitted = useCallback(
    (patient: InfertilityPatientData) => {
      if (patient.status?.toLowerCase() === "admitted") return;

      updatePatientStatus({
        id: patient.id,
        status: "Admitted",
      });
    },
    [updatePatientStatus]
  );

  const handleCloseOrderInvestigation = useCallback(() => {
    setIsOrderInvestigationOpen(false);
    setSelectedPatientForInvestigation(null);
  }, []);

  return (
    <div className="min-h-screen bg-fnh-porcelain pb-2 sm:pb-3 lg:pb-4 w-full overflow-x-hidden">
      <div className="mx-auto w-full max-w-full px-3 sm:px-4 lg:px-6 pt-16 sm:pt-12 lg:pt-2">
        <div className="space-y-4 sm:space-y-5 lg:space-y-6 w-full">
          {/* Page Header */}
          <div className="px-0.5 sm:px-2 lg:px-4">
            <PageHeader
              title="HSI Center Patients"
              subtitle="Manage patient cases, partner details, and investigations."
              actions={
                <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center">
                  <InfertilityCashTrackerWidget />
                  <NewPatientButton
                    onClick={actions.openAddModal}
                    disabled={isPatientsInitialLoading}
                  />
                </div>
              }
            />
          </div>

          {/* Tabs */}
          <div className="px-1 sm:px-2 lg:px-4 pb-2">
            <div role="tablist" aria-label="HSI records" className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-clinic-line bg-white p-1 shadow-2xs">
              {(
                [
                  { id: "patients", label: "Patients", Icon: ClipboardList },
                  { id: "investigations", label: "Investigations", Icon: FlaskConical },
                ] as const
              ).map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`relative inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? "text-white"
                        : "text-clinic-ink hover:bg-clinic-soft"
                    }`}
                    onClick={() => handleTabChange(id)}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="hsi-records-tab-pill"
                        transition={SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-xl bg-clinic shadow-xs"
                      />
                    )}
                    <Icon aria-hidden size={16} className="relative z-10" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search Bar */}
          <div className="px-0 sm:px-2 lg:px-4 pb-2 sm:pb-4 lg:pb-6">
            <InfertilitySearch
              disabled={
                activeTab === "patients"
                  ? isPatientsInitialLoading
                  : isTestsInitialLoading
              }
              recordCount={totalRecords}
              activeTab={activeTab}
            />
          </div>

          {/* Table Container */}
          <div className="px-0 sm:px-2 lg:px-4">
            <div
              ref={tableContainerRef}
              className={`clinic-panel overflow-hidden transition-opacity duration-150 ${
                isActiveTabUpdating ? "opacity-65" : "opacity-100"
              }`}
            >
              {activeTab === "patients" ? (
                isPatientsError && !patientResult ? (
                  <LoadError
                    message="Could not load HSI Center patients."
                    onRetry={() => void refetchPatients()}
                  />
                ) : (
                  <>
                    <TableTitle title="HSI patient records" hint="Select a patient’s name to open their overview." />
                    <PatientTable
                      tableData={normalizedPatientData}
                      isLoading={isPatientsInitialLoading}
                      onEdit={actions.openEditModal}
                      onEditInvestigation={handleEditInvestigation}
                      onOrderInvestigation={handleOrderInvestigation}
                      onSetAdmitted={handleSetAdmitted}
                      isStatusUpdating={isUpdatingPatientStatus}
                      startIndex={startIndex}
                    />
                  </>
                )
              ) : isTestsError && !testsResult ? (
                <LoadError
                  message="Could not load investigations."
                  onRetry={() => void refetchTests()}
                />
              ) : (
                <>
                  <TableTitle title="Investigation records" hint="Select a patient’s name to open their overview." />
                  <InvestigationsTable
                    tableData={testsResult?.data || []}
                    isLoading={isTestsInitialLoading}
                    onEdit={handleEditInvestigation}
                    startIndex={startIndex}
                  />
                </>
              )}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-4">
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalResults={totalRecords}
                  startIndex={startIndex}
                  endIndex={endIndex}
                  onPageChange={handlePageChange}
                  scrollContainerRef={tableContainerRef}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filter Panel (Slide-out) */}
      {activeTab === "patients" ? <PatientFilters /> : <Filters />}

      {/* Floating Export Bar */}
      {activeTab === "investigations" && <ExportActionBar recordCount={totalRecords} />}

      <OrderInvestigationModal
        isOpen={isOrderInvestigationOpen}
        onClose={handleCloseOrderInvestigation}
        patient={selectedPatientForInvestigation}
        onEditInvestigation={handleEditInvestigation}
      />

      {/* Portals */}
      {(modals.isAddOpen || modals.isAddClosing) && (
        <ClientPortal>
          <AddNewDataInfertility
            isOpen={modals.isAddOpen && !modals.isAddClosing}
            onClose={actions.closeAddModal}
          />
        </ClientPortal>
      )}

      {(modals.isEditOpen || modals.isEditClosing) &&
        modals.selectedPatient && (
          <ClientPortal>
            <EditDataInfertility
              isOpen={modals.isEditOpen && !modals.isEditClosing}
              onClose={actions.closeEditModal}
              patientData={modals.selectedPatient}
              onOpenInvestigation={handleOpenInvestigationFromEdit}
            />
          </ClientPortal>
        )}

      {selectedInvestigation && (
        <ClientPortal>
          <EditInvestigationModal
            isOpen={isEditInvestigationOpen}
            onClose={() => {
              setIsEditInvestigationOpen(false);
            }}
            investigationData={selectedInvestigation}
          />
        </ClientPortal>
      )}
    </div>
  );
});

InfertilityManagement.displayName = "InfertilityManagement";

/** Shown instead of a table when the list request fails, so it never reads as "No results". */
const LoadError: React.FC<{ message: string; onRetry: () => void }> = ({
  message,
  onRetry,
}) => (
  <div role="alert" className="p-8 text-center">
    <p className="text-sm font-medium text-red-700">{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className="mt-3 inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
    >
      Try again
    </button>
  </div>
);

export default InfertilityManagement;
