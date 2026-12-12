"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock3, ListFilter } from "lucide-react";
import { DASHBOARD_WORKSPACES } from "@/lib/dashboardWorkspaces";
import { formatBDT } from "@/lib/timezone";
import type {
  ActivityStatus,
  DashboardSource,
  DashboardWorkload,
} from "../types";
import { workspaceVisuals } from "./FrontDeskOverview";
import motion from "@/components/ui/icon-motion.module.css";

const statuses: Record<ActivityStatus, { label: string; style: string }> = {
  recorded: { label: "Recorded", style: "bg-slate-100 text-slate-700" },
  "discharge-logged": {
    label: "Discharge logged",
    style: "bg-sky-50 text-sky-800",
  },
  "report-complete": {
    label: "Marked complete",
    style: "bg-emerald-50 text-emerald-800",
  },
  "report-open": {
    label: "Not marked complete",
    style: "bg-amber-50 text-amber-900",
  },
};

export function PatientActivity({
  sources,
  workload,
  isLoading,
  twoColumn = false,
}: {
  sources: DashboardSource[];
  workload?: DashboardWorkload[];
  isLoading: boolean;
  twoColumn?: boolean;
}) {
  const [selected, setSelected] = useState<DashboardSource | "all">("all");
  const source =
    selected !== "all" && sources.includes(selected) ? selected : "all";
  const tabs = [
    { id: "all" as const, label: "All" },
    ...sources.map((id) => ({ id, label: DASHBOARD_WORKSPACES[id].tab })),
  ];
  const items =
    workload
      ?.filter((group) => source === "all" || source === group.source)
      .flatMap((group) => group.recent)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6) ?? [];

  return (
    <section
      aria-labelledby="patient-activity-title"
      aria-busy={isLoading}
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
    >
      <div className="px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="patient-activity-title"
              className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg"
            >
              Recent patient activity
            </h2>
            <p className="text-xs text-slate-600 sm:text-sm">
              Latest visits, admissions and test orders.
            </p>
          </div>
          <Link
            href={
              source === "all"
                ? "/patient-records"
                : DASHBOARD_WORKSPACES[source].href
            }
            className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-semibold text-clinic-ink transition-colors hover:bg-clinic-soft focus-visible:outline-2 focus-visible:outline-clinic"
          >
            {source === "all" ? "Patient records" : "Open workspace"}{" "}
            <ArrowUpRight aria-hidden size={14} />
          </Link>
        </div>
        <div
          role="group"
          aria-label="Filter patient activity"
          className="my-3 flex flex-wrap gap-1.5"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={source === tab.id}
              onClick={() => setSelected(tab.id)}
              className={`min-h-8 cursor-pointer rounded-xl px-2.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clinic sm:px-3 ${
                source === tab.id
                  ? "bg-clinic-hover text-white shadow-2xs"
                  : "bg-slate-100 text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-label="Loading patient activity"
          className={`grid flex-1 gap-2 px-4 pb-4 sm:px-5 ${
            twoColumn ? "@[52rem]:grid-cols-2" : ""
          }`}
        >
          {Array.from({ length: 4 }, (_, row) => (
            <div
              key={row}
              className="h-16 rounded-xl bg-slate-100 motion-safe:animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="grid flex-1 min-h-48 place-items-center border-t border-slate-100 px-4 py-6 text-center text-sm text-slate-700">
          <div>
            <span className="mx-auto mb-2.5 grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-500">
              <ListFilter aria-hidden size={18} />
            </span>
            <p className="font-medium">
              {workload
                ? "No recent activity in this view"
                : "Patient activity is temporarily unavailable"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {workload
                ? "New entries appear here automatically as they’re recorded."
                : "Data will resume syncing automatically."}
            </p>
          </div>
        </div>
      ) : twoColumn ? (
        <ul className="grid flex-1 grid-cols-1 gap-2.5 border-t border-slate-100 bg-slate-50/40 p-4 @[52rem]:grid-cols-2 sm:p-5">
          {items.map((item) => {
            const { Icon, colour } = workspaceVisuals[item.source];
            const status = statuses[item.status];
            return (
              <li
                key={`${item.source}:${item.id}`}
                className={`${motion.trigger} flex min-w-0 items-start gap-3 rounded-xl border border-slate-200/75 bg-white px-3.5 py-3 transition-colors hover:border-clinic-line/80 hover:bg-clinic-soft/20`}
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-xl ${colour}`}
                >
                  <Icon aria-hidden size={17} className={motion.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm leading-tight font-semibold text-slate-900">
                    {item.name}
                  </p>
                  <p className="mt-1 truncate text-xs text-slate-600">
                    {item.department ?? DASHBOARD_WORKSPACES[item.source].label}
                    <span className="ml-1.5 inline-block font-mono text-xs text-slate-500">
                      {item.reference}
                    </span>
                  </p>
                  <time
                    dateTime={item.date}
                    className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500"
                  >
                    <Clock3 aria-hidden size={12} />{" "}
                    {formatBDT(item.date, "d MMM, h:mm a")}
                  </time>
                </div>
                <span
                  className={`shrink-0 rounded-lg px-2 py-1 text-center text-xs leading-snug font-medium ${status.style}`}
                >
                  {status.label}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="flex-1 divide-y divide-slate-100 border-t border-slate-100">
          {items.map((item) => {
            const { Icon, colour } = workspaceVisuals[item.source];
            const status = statuses[item.status];
            return (
              <li
                key={`${item.source}:${item.id}`}
                className={`${motion.trigger} flex min-w-0 items-start gap-2.5 px-4 py-3 transition-colors hover:bg-slate-50/80 sm:gap-3 sm:px-5`}
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-xl ${colour}`}
                >
                  <Icon aria-hidden size={17} className={motion.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-tight font-semibold break-words text-slate-900">
                    {item.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {item.department ?? DASHBOARD_WORKSPACES[item.source].label}
                    <span className="ml-1.5 inline-block font-mono text-xs text-slate-500">
                      {item.reference}
                    </span>
                  </p>
                  <time
                    dateTime={item.date}
                    className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500"
                  >
                    <Clock3 aria-hidden size={12} />{" "}
                    {formatBDT(item.date, "d MMM, h:mm a")}
                  </time>
                </div>
                <span
                  className={`max-w-28 shrink-0 rounded-lg px-2 py-1 text-center text-xs leading-snug font-medium ${status.style}`}
                >
                  {status.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
