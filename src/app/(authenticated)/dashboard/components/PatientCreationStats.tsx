"use client";

import { useState } from "react";
import { UserRoundPlus, UsersRound } from "lucide-react";
import type { PatientCreationStat } from "../types";

const periods = [
  { value: "today", label: "Today" },
  { value: "last7Days", label: "7 days" },
  { value: "last30Days", label: "30 days" },
  { value: "allTime", label: "All time" },
] as const;

type Period = typeof periods[number]["value"];

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ""}${parts.length > 1 ? parts.at(-1)?.[0] ?? "" : ""}`.toUpperCase();
}

export function PatientCreationStats({ data, isLoading, isAdmin }: {
  data?: PatientCreationStat[];
  isLoading: boolean;
  isAdmin: boolean;
}) {
  const [period, setPeriod] = useState<Period>("today");
  const Icon = isAdmin ? UsersRound : UserRoundPlus;
  const rows = data?.filter(item => item[period] > 0).sort((a, b) => b[period] - a[period] || a.staffName.localeCompare(b.staffName)) ?? [];
  const total = rows.reduce((sum, row) => sum + row[period], 0);

  return (
    <section aria-labelledby="patient-entry-title" aria-busy={isLoading} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-clinic-soft text-clinic-ink"><Icon aria-hidden size={18} /></span>
        <div>
          <h2 id="patient-entry-title" className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">{isAdmin ? "Patient registrations by staff" : "Your patient registrations"}</h2>
          <p className="text-xs text-slate-600 sm:text-sm">New patient profiles, not repeat visits.</p>
        </div>
      </div>

      {isLoading ? (
        <div role="status" aria-label="Loading patient registrations" className="mt-4 h-28 rounded-xl bg-slate-100 motion-safe:animate-pulse" />
      ) : !data ? (
        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Registrations are unavailable. Try refreshing the dashboard.</p>
      ) : !isAdmin ? (
        <dl className="mt-3 grid grid-cols-2 gap-2 @[42rem]:grid-cols-4">
          {periods.map(({ value, label }) => (
            <div key={value} className={`rounded-xl border p-3 ${value === "today" ? "border-clinic-line bg-clinic-soft" : "border-slate-100 bg-slate-50"}`}>
              <dt className="text-xs font-medium text-slate-700">{label}</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900">{(data[0]?.[value] ?? 0).toLocaleString("en-BD")}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <>
          <div role="group" aria-label="Patient registration period" className="my-3 flex flex-wrap gap-1.5">
            {periods.map(({ value, label }) => (
              <button key={value} type="button" aria-pressed={value === period} onClick={() => setPeriod(value)}
                className={`min-h-9 rounded-xl px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clinic ${value === period ? "bg-clinic-hover text-white" : "bg-slate-100 text-slate-700 hover:bg-clinic-soft"}`}>
                {label}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="mb-2 text-xs font-semibold text-clinic-ink">{total.toLocaleString("en-BD")} new {total === 1 ? "profile" : "profiles"}</p>
          {rows.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">No new profiles in this period.</p>
          ) : (
            <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100">
              {rows.map(row => (
                <li key={row.staffId} className="flex items-center gap-2.5 px-3 py-2.5 text-sm">
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-clinic-soft text-xs font-semibold text-clinic-ink">{initials(row.staffName)}</span>
                  <span className="min-w-0 flex-1 font-medium text-slate-800">{row.staffName}</span>
                  <span className="font-semibold tabular-nums text-slate-900">{row[period].toLocaleString("en-BD")}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
