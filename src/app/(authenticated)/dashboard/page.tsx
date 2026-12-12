"use client";

import { AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAuth } from "@/app/AuthContext";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useEndShift } from "@/hooks/useEndShift";
import { getDashboardSources } from "@/lib/dashboardWorkspaces";
import {
  getRoleDisplayName,
  isAdminRole,
  normalizeRole,
  SystemRole,
} from "@/lib/roles";
import { AdmissionBreakdownCard } from "./components/AdmissionBreakdownCard";
import {
  FrontDeskHeader,
  TodayWorkload,
  WorkspaceLinks,
} from "./components/FrontDeskOverview";
import { PatientActivity } from "./components/PatientActivity";
import { PatientCreationStats } from "./components/PatientCreationStats";
import { SessionCashTracker } from "./components/SessionCashTracker";
import { useDashboardData } from "./hooks/useDashboardStats";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, isError, refetch } =
    useDashboardData(user);
  const [showEndShift, setShowEndShift] = useState(false);
  const { endShift, isEnding } = useEndShift();
  if (!user) return null;

  const isAdmin = isAdminRole(user.role);
  const viewerKey = `${user.id}-${user.role}`;
  const sources = getDashboardSources(user.role);

  const handleSilentSync = () => {
    void refetch();
    void queryClient.invalidateQueries({
      queryKey: ["session-cash", user.id],
    });
  };

  const cash = (
    <section
      id="cash-tracker"
      tabIndex={-1}
      className="h-full min-w-0 scroll-mt-20 rounded-2xl lg:scroll-mt-4"
    >
      <SessionCashTracker key={viewerKey} />
    </section>
  );
  const activity = (
    <PatientActivity
      key={viewerKey}
      sources={sources}
      workload={data?.workload}
      isLoading={isLoading}
      twoColumn={isAdmin}
    />
  );
  const admissionsBreakdown = sources.includes("admissions") ? (
    <AdmissionBreakdownCard
      key={`${viewerKey}-admissions`}
      data={data?.admissionBreakdown}
      isLoading={isLoading}
    />
  ) : null;
  const registrations = (
    <PatientCreationStats
      key={viewerKey}
      data={data?.patientCreationStats}
      isLoading={isLoading}
      isAdmin={isAdmin}
    />
  );

  return (
    <div className="min-h-screen w-full min-w-0 bg-[#f5f8f7] pt-16 pb-10 sm:pt-12 lg:pt-4">
      <div className="@container mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-3 sm:gap-5 sm:px-5 xl:px-7">
        <FrontDeskHeader
          firstName={user.firstName}
          roleName={getRoleDisplayName(user.role)}
          snapshotAt={data?.snapshotAt}
          syncing={isFetching}
          isError={isError}
          onSync={handleSilentSync}
          onEndShift={
            normalizeRole(user.role) !== SystemRole.ADMIN
              ? () => setShowEndShift(true)
              : undefined
          }
        />

        {isError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950"
          >
            <span className="flex items-start gap-2">
              <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
              {data
                ? "Live sync is temporarily interrupted. Showing the latest saved figures."
                : "Dashboard data is temporarily unavailable."}
            </span>
            <button
              type="button"
              onClick={handleSilentSync}
              className="cursor-pointer rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100/60"
            >
              Retry
            </button>
          </div>
        )}

        {/* Band 1: Today's Live Workload + Quick Access */}
        <div className="grid items-stretch gap-4 @[50rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] sm:gap-5">
          <TodayWorkload
            sources={sources}
            workload={data?.workload}
            isLoading={isLoading}
          />
          <WorkspaceLinks role={user.role} sources={sources} />
        </div>

        {isAdmin ? (
          <>
            {/* Band 2: Reception Cash Tracker */}
            {cash}

            {/* Band 3: Admissions Breakdown & Staff Registrations (equal-height pair) */}
            <div
              className={`grid min-w-0 items-stretch gap-4 sm:gap-5 ${
                admissionsBreakdown ? "@[52rem]:grid-cols-2" : ""
              }`}
            >
              {admissionsBreakdown}
              {registrations}
            </div>

            {/* Band 4: Recent Patient Activity (balanced 2-column grid on desktop) */}
            {activity}
          </>
        ) : (
          <>
            {/* Band 2: Patient Activity + Cash Tracker side-by-side */}
            <div className="grid min-w-0 items-stretch gap-4 @[54rem]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] sm:gap-5">
              <div className="min-w-0">{activity}</div>
              <div className="min-w-0">{cash}</div>
            </div>

            {/* Band 3: Admissions Breakdown & Staff Registrations */}
            <div
              className={`grid min-w-0 items-stretch gap-4 sm:gap-5 ${
                admissionsBreakdown ? "@[52rem]:grid-cols-2" : ""
              }`}
            >
              {admissionsBreakdown}
              {registrations}
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={showEndShift}
        isLoading={isEnding}
        onClose={() => setShowEndShift(false)}
        onConfirm={() =>
          void endShift(() => {
            setShowEndShift(false);
            void logout();
          }, false)
        }
        title="End shift and log out"
        confirmLabel="End shift and log out"
        variant="warning"
      >
        <p className="font-medium">
          Have you handed over the cash you collected?
        </p>
        <p className="mt-2 text-sm text-slate-600">
          Ending the shift closes your active cash shifts and signs you out on
          all devices.
        </p>
      </ConfirmModal>
    </div>
  );
}
