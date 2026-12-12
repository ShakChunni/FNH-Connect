"use client";

import { AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAuth } from "@/app/AuthContext";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useEndShift } from "@/hooks/useEndShift";
import { getDashboardSources } from "@/lib/dashboardWorkspaces";
import { getRoleDisplayName, isAdminRole, normalizeRole, SystemRole } from "@/lib/roles";
import { AdmissionBreakdownCard } from "./components/AdmissionBreakdownCard";
import { FrontDeskHeader, TodayWorkload, WorkspaceLinks } from "./components/FrontDeskOverview";
import { PatientActivity } from "./components/PatientActivity";
import { PatientCreationStats } from "./components/PatientCreationStats";
import { SessionCashTracker } from "./components/SessionCashTracker";
import { useDashboardData } from "./hooks/useDashboardStats";
import styles from "./dashboard.module.css";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, isError, refetch } = useDashboardData(user);
  const [showEndShift, setShowEndShift] = useState(false);
  const { endShift, isEnding } = useEndShift();
  if (!user) return null;

  const isAdmin = isAdminRole(user.role);
  const viewerKey = `${user.id}-${user.role}`;
  const sources = getDashboardSources(user.role);
  const cash = (
    <section id="cash-tracker" tabIndex={-1} className="min-w-0 scroll-mt-20 rounded-2xl lg:scroll-mt-4">
      <SessionCashTracker key={viewerKey} />
    </section>
  );
  const activity = <PatientActivity key={viewerKey} sources={sources} workload={data?.workload} isLoading={isLoading} />;
  const admissionsBreakdown = sources.includes("admissions") ? (
    <AdmissionBreakdownCard key={`${viewerKey}-admissions`} data={data?.admissionBreakdown} isLoading={isLoading} />
  ) : null;
  const registrations = <PatientCreationStats key={viewerKey} data={data?.patientCreationStats} isLoading={isLoading} isAdmin={isAdmin} />;

  return (
    <div className="min-h-screen w-full min-w-0 bg-[#f5f8f7] pt-16 pb-8 sm:pt-12 lg:pt-3">
      <div className="@container mx-auto flex w-full max-w-[1480px] flex-col gap-4 px-3 sm:gap-5 sm:px-5 xl:px-7">
        <FrontDeskHeader
          firstName={user.firstName}
          roleName={getRoleDisplayName(user.role)}
          snapshotAt={data?.snapshotAt}
          refreshing={isFetching}
          isError={isError}
          onRefresh={() => {
            void refetch();
            void queryClient.invalidateQueries({ queryKey: ["session-cash", user.id] });
          }}
          onEndShift={normalizeRole(user.role) !== SystemRole.ADMIN ? () => setShowEndShift(true) : undefined}
        />
        {isError && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-950">
            <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
            {data ? "Couldn’t refresh the dashboard. The figures are from the last successful update." : "Dashboard activity is unavailable right now. Use Refresh dashboard to try again."}
          </div>
        )}
        <div className="grid items-stretch gap-3 @[48rem]:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] sm:gap-4">
          <WorkspaceLinks role={user.role} sources={sources} />
          <TodayWorkload sources={sources} workload={data?.workload} isLoading={isLoading} />
        </div>
        {isAdmin ? (
          <>
            {cash}
            <div className="grid min-w-0 items-start gap-4 @[52rem]:grid-cols-2 sm:gap-5">
              {admissionsBreakdown}
              {registrations}
            </div>
            {activity}
          </>
        ) : (
          <>
            <div className="grid min-w-0 items-start gap-4 @[52rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] sm:gap-5">
              <div className="min-w-0 @[52rem]:col-start-2 @[52rem]:row-start-1">{cash}</div>
              <div className="min-w-0 @[52rem]:col-start-1 @[52rem]:row-start-1">{activity}</div>
            </div>
            <div className={`grid min-w-0 items-start gap-4 sm:gap-5 ${admissionsBreakdown ? "@[52rem]:grid-cols-2" : ""}`}>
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
        onConfirm={() => void endShift(() => { setShowEndShift(false); void logout(); }, false)}
        title="End shift and log out"
        confirmLabel="End shift and log out"
        variant="warning"
      >
        <p className="font-medium">Have you handed over the cash you collected?</p>
        <p className="mt-2 text-sm text-slate-600">Ending the shift closes your active cash shifts and signs you out on all devices.</p>
      </ConfirmModal>
    </div>
  );
}
