import Link from "next/link";
import {
  Activity, ArrowDown, ArrowUpRight, Baby, Building2, CalendarDays,
  ClipboardList, Grid2X2, Microscope, Pill, Power, RefreshCw, Stethoscope, Wallet,
} from "lucide-react";
import { DASHBOARD_WORKSPACES } from "@/lib/dashboardWorkspaces";
import { canAccessApplicationPath, isAdminRole } from "@/lib/roles";
import { formatBDT } from "@/lib/timezone";
import type { DashboardSource, DashboardWorkload } from "../types";
import styles from "../dashboard.module.css";
import motion from "@/components/ui/icon-motion.module.css";

export const workspaceVisuals = {
  admissions: { Icon: Building2, colour: "bg-teal-50 text-teal-800" },
  pathology: { Icon: Microscope, colour: "bg-indigo-50 text-indigo-800" },
  chamber: { Icon: Stethoscope, colour: "bg-amber-50 text-amber-900" },
  hsi: { Icon: Baby, colour: "bg-clinic-hsi-tint text-clinic-hsi-ink" },
};

const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
const panel = "min-w-0 rounded-3xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:p-4 lg:p-5";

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
    <header className={`${styles.hero} ${styles.reveal} rounded-[1.7rem] border border-teal-100 px-4 py-5 text-slate-950 shadow-xs sm:px-7 sm:py-6`}>
      <div className="flex flex-col gap-4 @[53rem]:flex-row @[53rem]:items-center @[53rem]:justify-between">
        <div className="min-w-0">
          <p className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-white/80 px-2.5 text-[11px] font-semibold tracking-wider text-teal-900 uppercase">
            <Activity aria-hidden size={13} /> General portal
          </p>
          <h1 className="mt-2 text-3xl leading-[1.08] font-semibold tracking-[-.045em] text-slate-950 sm:text-[2.85rem]">Front desk dashboard</h1>
          <p className="mt-2 text-sm text-slate-700">
            {firstName ? <><span className="font-semibold text-slate-900">Welcome, {firstName}.</span><span aria-hidden className="mx-1.5">·</span></> : null}
            {roleName}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-teal-100 bg-white/85 px-2.5 py-2 sm:px-3">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-800"><CalendarDays size={16} /></span>
            <div>
              <p className="text-sm font-semibold leading-tight">{formatBDT(date, "EEE, d MMM yyyy")}</p>
              <p className="mt-0.5 text-xs text-slate-600">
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
            className={`${motion.trigger} grid size-10 place-items-center rounded-xl border border-teal-100 bg-white text-teal-900 transition-colors hover:bg-teal-50 disabled:opacity-50 ${focusStyle}`}
          >
            <RefreshCw aria-hidden className={`${motion.icon} ${motion.iconRotate} size-4 ${refreshing ? "motion-safe:animate-spin" : ""}`} />
          </button>
          {onEndShift && (
            <button
              type="button" onClick={onEndShift}
              className={`${motion.trigger} inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal-100 bg-white px-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-teal-50 ${focusStyle}`}
            >
              <Power aria-hidden size={14} className={motion.icon} /> End shift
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
    <nav aria-label="Quick access" className={`${panel} ${styles.reveal} ${styles.revealNext}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-950 sm:text-lg"><Grid2X2 aria-hidden size={18} className="text-teal-800" /> Quick access</h2>
        <a href="#cash-tracker" className={`${motion.trigger} inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-teal-50 px-2 text-xs font-semibold text-teal-900 hover:bg-teal-100 ${focusStyle}`}>
          <Wallet aria-hidden size={13} className={motion.icon} /> Cash Tracker <ArrowDown aria-hidden size={12} />
        </a>
      </div>
      <ul className="grid grid-cols-2 gap-2">
        {links.map(({ label, href, Icon, colour }) => (
          <li key={href} className="min-w-0">
            <Link href={href} className={`${motion.trigger} group flex h-full min-h-[52px] items-center gap-1.5 rounded-[.9rem] border border-slate-100 bg-[#f8faf9] p-1.5 text-slate-900 transition-colors hover:border-teal-200 hover:bg-teal-50 sm:gap-2.5 sm:px-2.5 ${focusStyle}`}>
              <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${colour}`}><Icon aria-hidden size={17} className={motion.icon} /></span>
              <span className="min-w-0 flex-1 text-xs leading-tight font-semibold sm:text-[13px]">{label}</span>
              <ArrowUpRight aria-hidden size={13} className={`${motion.arrow} hidden shrink-0 text-slate-500 group-hover:text-teal-800 sm:inline`} />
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
    <section aria-labelledby="today-workload" aria-busy={isLoading} className={`${panel} ${styles.reveal} ${styles.revealLast}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="today-workload" className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-950 sm:text-lg"><Activity aria-hidden size={18} className="text-teal-800" /> Today’s workload</h2>
        <p className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700">Bangladesh time</p>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {sources.map(source => {
          const { Icon, colour } = workspaceVisuals[source];
          const count = counts.get(source);
          return (
            <div key={source} className={`${motion.trigger} flex min-w-0 flex-col gap-0.5 rounded-2xl border border-slate-100 bg-[#f8faf9] p-2.5 transition-colors hover:border-teal-100 hover:bg-teal-50/45 sm:px-3`}>
              <dt className="flex min-h-7 items-center gap-1.5 text-xs leading-tight font-medium text-slate-700 sm:text-sm">
                <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${colour}`}><Icon aria-hidden size={15} className={motion.icon} /></span>
                {DASHBOARD_WORKSPACES[source].metric}
              </dt>
              <dd className="pl-0.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-950 sm:text-[1.7rem]">
                {isLoading ? <span aria-label="Loading" className="block h-8 w-10 rounded-lg bg-slate-100 motion-safe:animate-pulse" />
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
