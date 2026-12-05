import Link from "next/link";
import {
  Activity, ArrowDown, ArrowUpRight, Baby, Building2, CalendarDays,
  ClipboardList, Microscope, Pill, Power, RefreshCw, Stethoscope,
} from "lucide-react";
import { DASHBOARD_WORKSPACES } from "@/lib/dashboardWorkspaces";
import { canAccessApplicationPath, isAdminRole } from "@/lib/roles";
import { formatBDT } from "@/lib/timezone";
import type { DashboardSource, DashboardWorkload } from "../types";
import styles from "../dashboard.module.css";

export const workspaceVisuals = {
  admissions: { Icon: Building2, colour: "bg-teal-50 text-teal-800" },
  pathology: { Icon: Microscope, colour: "bg-indigo-50 text-indigo-800" },
  chamber: { Icon: Stethoscope, colour: "bg-amber-50 text-amber-900" },
  hsi: { Icon: Baby, colour: "bg-rose-50 text-rose-800" },
};

const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";

export function FrontDeskHeader({ firstName, roleName, snapshotAt, refreshing, isError, onRefresh, onEndShift }: {
  firstName?: string;
  roleName: string;
  snapshotAt?: string;
  refreshing: boolean;
  isError: boolean;
  onRefresh: () => void;
  onEndShift?: () => void;
}) {
  const date = snapshotAt ?? new Date();
  return (
    <header className={`${styles.hero} ${styles.reveal} rounded-[1.6rem] px-5 py-6 text-white shadow-sm sm:px-8 sm:py-8`}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <p className="inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-2.5 text-[11px] font-semibold tracking-wider text-teal-50 uppercase">
              <Activity aria-hidden size={13} /> General portal
            </p>
            <p className="text-xs font-medium text-teal-50/85">{roleName}</p>
          </div>
          <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-[2.55rem]">Front desk dashboard</h1>
          <p className="mt-1.5 text-sm text-teal-50/90 sm:text-base">
            {firstName ? `Welcome, ${firstName}. ` : ""}See today’s work and jump to the tools you need.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/20 bg-[#153a42] px-3 py-2.5">
            <CalendarDays aria-hidden className="size-[18px] shrink-0 text-teal-100" />
            <div>
              <p className="text-sm font-semibold leading-tight">{formatBDT(date, "EEE, d MMM yyyy")}</p>
              <p className="mt-0.5 text-xs text-teal-50/80">
                {refreshing ? "Refreshing…" : isError ? "Refresh unavailable" : snapshotAt ? `Updated ${formatBDT(date, "h:mm a")} · Dhaka` : "Dhaka time"}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
            disabled={refreshing}
            onClick={onRefresh}
            className="grid size-11 place-items-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
          >
            <RefreshCw aria-hidden className={`size-4 ${refreshing ? "motion-safe:animate-spin" : ""}`} />
          </button>
          {onEndShift && (
            <button
              type="button" onClick={onEndShift}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Power aria-hidden size={15} /> End shift
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function WorkspaceLinks({ role, sources }: { role: string; sources: DashboardSource[] }) {
  const links = sources.map(source => ({
    label: DASHBOARD_WORKSPACES[source].label,
    href: DASHBOARD_WORKSPACES[source].href,
    ...workspaceVisuals[source],
  }));
  if (canAccessApplicationPath(role, "general", "/patient-records")) {
    links.unshift({ label: "Patient Records", Icon: ClipboardList, href: "/patient-records", colour: "bg-sky-50 text-sky-800" });
  }
  if (isAdminRole(role) && canAccessApplicationPath(role, "general", "/medicine-inventory")) {
    links.push({ label: "Medicine Inventory", Icon: Pill, href: "/medicine-inventory", colour: "bg-violet-50 text-violet-800" });
  }
  return (
    <nav aria-label="Quick access" className={`${styles.reveal} ${styles.revealNext}`}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight text-slate-800 sm:text-base">Quick access</h2>
        <a href="#cash-tracker" className={`inline-flex min-h-8 items-center gap-1 rounded-md px-1 text-xs font-semibold text-teal-800 hover:underline ${focusStyle}`}>
          Cash Tracker <ArrowDown aria-hidden size={13} />
        </a>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 @[42rem]:grid-cols-3 @[66rem]:grid-cols-6">
        {links.map(({ label, href, Icon, colour }) => (
          <li key={href} className="min-w-0">
            <Link href={href} className={`group flex h-full min-h-[64px] items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 text-slate-800 transition-colors hover:border-teal-200 hover:bg-teal-50/40 sm:p-3 ${focusStyle}`}>
              <span className={`grid size-8 shrink-0 place-items-center rounded-xl ${colour}`}><Icon aria-hidden size={16} /></span>
              <span className="min-w-0 flex-1 text-xs leading-tight font-semibold sm:text-[13px]">{label}</span>
              <ArrowUpRight aria-hidden size={13} className="hidden shrink-0 text-slate-500 transition-transform group-hover:text-teal-800 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5 sm:inline" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function TodayWorkload({ sources, workload, isLoading }: {
  sources: DashboardSource[];
  workload?: DashboardWorkload[];
  isLoading: boolean;
}) {
  const counts = new Map(workload?.map(item => [item.source, item.today]));
  return (
    <section aria-labelledby="today-workload" aria-busy={isLoading} className={`${styles.reveal} ${styles.revealLast}`}>
      <div className="mb-3 flex items-end justify-between gap-2">
        <div>
          <h2 id="today-workload" className="text-base font-semibold text-slate-900 sm:text-lg">Today’s workload</h2>
          <p className="text-xs text-slate-600 sm:text-sm">Records dated today in Bangladesh time.</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2.5 @[42rem]:grid-cols-4 sm:gap-3">
        {sources.map(source => {
          const { Icon, colour } = workspaceVisuals[source];
          const count = counts.get(source);
          return (
            <div key={source} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white px-3.5 pt-3.5 pb-4 shadow-xs sm:px-4">
              <dt className="flex min-h-8 items-center gap-2 text-xs leading-tight font-medium text-slate-700 sm:text-sm">
                <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${colour}`}><Icon aria-hidden size={16} /></span>
                {DASHBOARD_WORKSPACES[source].metric}
              </dt>
              <dd className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-slate-900">
                {isLoading ? <span aria-label="Loading" className="block h-9 w-12 rounded-lg bg-slate-100 motion-safe:animate-pulse" />
                  : count === undefined ? <span aria-label="Unavailable" className="text-slate-500">—</span>
                    : count.toLocaleString("en-BD")}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
