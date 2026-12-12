import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowUpRight,
  Baby,
  Building2,
  CalendarDays,
  ClipboardList,
  Grid2X2,
  Microscope,
  Pill,
  Power,
  Stethoscope,
  Wallet,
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

const focusStyle =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
const panel =
  "flex h-full flex-col min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5";

export function FrontDeskHeader({
  firstName,
  roleName,
  snapshotAt,
  syncing,
  isError,
  onSync,
  onEndShift,
}: {
  firstName?: string;
  roleName: string;
  snapshotAt?: string;
  syncing: boolean;
  isError: boolean;
  onSync: () => void;
  onEndShift?: () => void;
}) {
  const date = snapshotAt ?? new Date();
  return (
    <header
      className={`clinic-page-heading ${styles.reveal} rounded-2xl border border-clinic-line px-4 py-4 text-slate-950 shadow-xs sm:px-6 sm:py-5`}
    >
      <div className="flex flex-col gap-3.5 @[50rem]:flex-row @[50rem]:items-center @[50rem]:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl leading-tight font-semibold tracking-tight text-slate-950 sm:text-3xl">
              Front desk dashboard
            </h1>
            <span className="inline-flex items-center rounded-full border border-clinic-line bg-clinic-soft/90 px-2.5 py-0.5 text-xs font-semibold text-clinic-ink">
              {roleName}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            {firstName ? (
              <>
                Welcome back,{" "}
                <span className="font-semibold text-slate-900">{firstName}</span>.
                Here&apos;s what&apos;s happening across the clinic today.
              </>
            ) : (
              "Live overview of clinic activity, admissions, and collections."
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-stretch gap-2">
          {/* Native date & quiet live status chip (tap to sync quietly if needed) */}
          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            title={
              isError
                ? "Connection interrupted — click to retry"
                : "Live auto-sync enabled (updates automatically)"
            }
            className={`group flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-default ${
              isError
                ? "border-amber-200 bg-amber-50/90 hover:bg-amber-50"
                : "border-clinic-line/80 bg-white/90 hover:border-clinic-line hover:bg-white"
            } ${focusStyle}`}
          >
            <span
              aria-hidden
              className={`grid size-8 shrink-0 place-items-center rounded-lg ${
                isError
                  ? "bg-amber-100 text-amber-800"
                  : "bg-clinic-soft text-clinic-ink"
              }`}
            >
              <CalendarDays size={16} />
            </span>
            <div>
              <p className="text-sm leading-tight font-semibold text-slate-900">
                {formatBDT(date, "EEE, d MMM yyyy")}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                <span
                  aria-hidden
                  className={`size-1.5 rounded-full ${
                    isError
                      ? "bg-amber-500"
                      : syncing
                        ? "bg-clinic motion-safe:animate-pulse"
                        : "bg-emerald-500"
                  }`}
                />
                {isError
                  ? "Sync paused · Tap to retry"
                  : syncing
                    ? "Syncing live data…"
                    : snapshotAt
                      ? `Live · ${formatBDT(date, "h:mm a")} BDT`
                      : "Live · Dhaka time"}
              </p>
            </div>
          </button>

          {onEndShift && (
            <button
              type="button"
              onClick={onEndShift}
              className={`${motion.trigger} inline-flex self-stretch min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 sm:text-sm ${focusStyle}`}
            >
              <Power aria-hidden size={15} className={motion.icon} /> End shift
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function WorkspaceLinks({
  role,
  sources,
}: {
  role: string;
  sources: DashboardSource[];
}) {
  const links = sources.map((source) => ({
    label: DASHBOARD_WORKSPACES[source].label,
    href: DASHBOARD_WORKSPACES[source].href,
    ...workspaceVisuals[source],
  }));
  if (canAccessApplicationPath(role, "general", "/patient-records")) {
    links.unshift({
      label: "Patient Records",
      Icon: ClipboardList,
      href: "/patient-records",
      colour: "bg-sky-50 text-sky-800",
    });
  }
  if (
    isAdminRole(role) &&
    canAccessApplicationPath(role, "general", "/medicine-inventory")
  ) {
    links.push({
      label: "Medicine Inventory",
      Icon: Pill,
      href: "/medicine-inventory",
      colour: "bg-violet-50 text-violet-800",
    });
  }
  return (
    <nav
      aria-label="Quick access"
      className={`${panel} ${styles.reveal} ${styles.revealLast}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-950 sm:text-lg">
          <Grid2X2 aria-hidden size={18} className="text-clinic-ink" /> Quick
          access
        </h2>
        <a
          href="#cash-tracker"
          className={`${motion.trigger} inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-clinic-soft px-2.5 text-xs font-semibold text-clinic-ink transition-colors hover:bg-clinic-tint ${focusStyle}`}
        >
          <Wallet aria-hidden size={13} className={motion.icon} /> Cash Tracker{" "}
          <ArrowDown aria-hidden size={12} />
        </a>
      </div>
      <ul className="grid flex-1 grid-cols-2 gap-2">
        {links.map(({ label, href, Icon, colour }) => (
          <li key={href} className="min-w-0">
            <Link
              href={href}
              className={`${motion.trigger} group flex h-full min-h-[54px] cursor-pointer items-center gap-2 rounded-xl border border-slate-100 bg-[#f8faf9] px-2.5 py-2 text-slate-900 transition-colors hover:border-clinic-line hover:bg-clinic-soft/60 ${focusStyle}`}
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-lg ${colour}`}
              >
                <Icon aria-hidden size={17} className={motion.icon} />
              </span>
              <span className="min-w-0 flex-1 text-xs leading-tight font-semibold sm:text-[13px]">
                {label}
              </span>
              <ArrowUpRight
                aria-hidden
                size={13}
                className={`${motion.arrow} hidden shrink-0 text-slate-400 group-hover:text-clinic-ink sm:inline`}
              />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function TodayWorkload({
  sources,
  workload,
  isLoading,
}: {
  sources: DashboardSource[];
  workload?: DashboardWorkload[];
  isLoading: boolean;
}) {
  const counts = new Map(workload?.map((item) => [item.source, item.today]));
  return (
    <section
      aria-labelledby="today-workload"
      aria-busy={isLoading}
      className={`${panel} ${styles.reveal} ${styles.revealNext}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="today-workload"
          className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-950 sm:text-lg"
        >
          <Activity aria-hidden size={18} className="text-clinic-ink" /> Today’s
          workload
        </h2>
        <p className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
          Bangladesh time
        </p>
      </div>
      <dl className="grid flex-1 grid-cols-2 gap-2.5">
        {sources.map((source) => {
          const { Icon, colour } = workspaceVisuals[source];
          const count = counts.get(source);
          return (
            <div
              key={source}
              className={`${motion.trigger} flex min-w-0 flex-col justify-between gap-1 rounded-xl border border-slate-100 bg-[#f8faf9] p-3 transition-colors hover:border-clinic-line hover:bg-clinic-soft/45`}
            >
              <dt className="flex min-h-7 items-center gap-2 text-xs leading-tight font-medium text-slate-700 sm:text-sm">
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-lg ${colour}`}
                >
                  <Icon aria-hidden size={15} className={motion.icon} />
                </span>
                <span className="min-w-0 leading-tight">
                  {DASHBOARD_WORKSPACES[source].metric}
                </span>
              </dt>
              <dd className="pl-0.5 text-2xl font-semibold tracking-tight tabular-nums text-slate-950 sm:text-[1.75rem]">
                {isLoading ? (
                  <span
                    aria-label="Loading"
                    className="block h-8 w-10 rounded-lg bg-slate-100 motion-safe:animate-pulse"
                  />
                ) : count === undefined ? (
                  <span aria-label="Unavailable" className="text-slate-400">
                    —
                  </span>
                ) : (
                  count.toLocaleString("en-BD")
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
