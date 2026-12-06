"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock3, ListFilter } from "lucide-react";
import { DASHBOARD_WORKSPACES } from "@/lib/dashboardWorkspaces";
import { formatBDT } from "@/lib/timezone";
import type { ActivityStatus, DashboardSource, DashboardWorkload } from "../types";
import { workspaceVisuals } from "./FrontDeskOverview";
import motion from "@/components/ui/icon-motion.module.css";

const statuses: Record<ActivityStatus, { label: string; style: string }> = {
  recorded: { label: "Recorded", style: "bg-slate-100 text-slate-700" },
  "discharge-logged": { label: "Discharge logged", style: "bg-sky-50 text-sky-800" },
  "report-complete": { label: "Marked complete", style: "bg-emerald-50 text-emerald-800" },
  "report-open": { label: "Not marked complete", style: "bg-amber-50 text-amber-900" },
};

export function PatientActivity({ sources, workload, isLoading }: {
  sources: DashboardSource[];
  workload?: DashboardWorkload[];
  isLoading: boolean;
}) {
  const [selected, setSelected] = useState<DashboardSource | "all">("all");
  const source = selected !== "all" && sources.includes(selected) ? selected : "all";
  const tabs = [{ id: "all" as const, label: "All" }, ...sources.map(id => ({ id, label: DASHBOARD_WORKSPACES[id].tab }))];
  const items = workload
    ?.filter(group => source === "all" || source === group.source)
    .flatMap(group => group.recent)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6) ?? [];

  return (
    <section aria-labelledby="patient-activity-title" aria-busy={isLoading} className="min-w-0 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
      <div className="px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="patient-activity-title" className="text-lg font-semibold tracking-tight text-slate-900">Patient activity</h2>
            <p className="text-xs text-slate-600 sm:text-sm">Latest visits, admissions and test orders.</p>
          </div>
          <Link href={source === "all" ? "/patient-records" : DASHBOARD_WORKSPACES[source].href} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-teal-700">
            {source === "all" ? "Patient records" : "Open workspace"} <ArrowUpRight aria-hidden size={14} />
          </Link>
        </div>
        <div role="group" aria-label="Filter patient activity" className="my-3 flex flex-wrap gap-1.5">
          {tabs.map(tab => (
            <button key={tab.id} type="button" aria-pressed={source === tab.id} onClick={() => setSelected(tab.id)}
              className={`min-h-9 rounded-xl px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:px-3 ${source === tab.id ? "bg-teal-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-teal-50 hover:text-teal-900"}`}>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div role="status" aria-label="Loading patient activity" className="space-y-2 px-4 pb-4 sm:px-5">
          {Array.from({ length: 4 }, (_, row) => <div key={row} className="h-14 rounded-xl bg-slate-100 motion-safe:animate-pulse" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="grid min-h-44 place-items-center border-t border-slate-100 px-4 py-6 text-center text-sm text-slate-700">
          <div>
            <span className="mx-auto mb-2.5 grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-500"><ListFilter aria-hidden size={18} /></span>
            <p className="font-medium">{workload ? "No recent activity in this view" : "Patient activity is unavailable"}</p>
            <p className="mt-1 text-xs text-slate-600">{workload ? "New entries will appear here as they’re recorded." : "Use Refresh dashboard to try again."}</p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {items.map(item => {
            const { Icon, colour } = workspaceVisuals[item.source];
            const status = statuses[item.status];
            return (
              <li key={`${item.source}:${item.id}`} className={`${motion.trigger} flex min-w-0 items-start gap-2.5 px-4 py-3 transition-colors hover:bg-slate-50/80 sm:gap-3 sm:px-5`}>
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${colour}`}><Icon aria-hidden size={17} className={motion.icon} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-tight font-semibold break-words text-slate-900">{item.name}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {item.department ?? DASHBOARD_WORKSPACES[item.source].label}
                    <span className="ml-1.5 inline-block font-mono text-[11px] text-slate-600">{item.reference}</span>
                  </p>
                  <time dateTime={item.date} className="mt-1 inline-flex items-center gap-1 text-xs text-slate-600">
                    <Clock3 aria-hidden size={12} /> {formatBDT(item.date, "d MMM, h:mm a")}
                  </time>
                </div>
                <span className={`max-w-24 rounded-lg px-1.5 py-1 text-center text-[11px] leading-snug font-medium sm:max-w-32 sm:px-2 ${status.style}`}>{status.label}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
