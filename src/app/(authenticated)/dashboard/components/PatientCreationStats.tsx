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

type Period = (typeof periods)[number]["value"];

const STAFF_BAR_PALETTES = [
  {
    avatar: "bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200/70",
    bar: "from-teal-500 to-emerald-400",
    track: "bg-teal-50/90",
  },
  {
    avatar: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200/70",
    bar: "from-sky-500 to-cyan-400",
    track: "bg-sky-50/90",
  },
  {
    avatar: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200/70",
    bar: "from-indigo-500 to-blue-400",
    track: "bg-indigo-50/90",
  },
  {
    avatar: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70",
    bar: "from-amber-500 to-orange-400",
    track: "bg-amber-50/90",
  },
  {
    avatar: "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200/70",
    bar: "from-violet-500 to-purple-400",
    track: "bg-violet-50/90",
  },
] as const;

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ""}${parts.length > 1 ? parts.at(-1)?.[0] ?? "" : ""}`.toUpperCase();
}

export function PatientCreationStats({
  data,
  isLoading,
  isAdmin,
}: {
  data?: PatientCreationStat[];
  isLoading: boolean;
  isAdmin: boolean;
}) {
  const [period, setPeriod] = useState<Period>("today");
  const Icon = isAdmin ? UsersRound : UserRoundPlus;
  const rows =
    data
      ?.filter((item) => item[period] > 0)
      .sort(
        (a, b) => b[period] - a[period] || a.staffName.localeCompare(b.staffName),
      ) ?? [];
  const total = rows.reduce((sum, row) => sum + row[period], 0);
  const topCount = rows[0]?.[period] ?? 0;

  return (
    <section
      aria-labelledby="patient-entry-title"
      aria-busy={isLoading}
      className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-clinic-soft text-clinic-ink">
          <Icon aria-hidden size={18} />
        </span>
        <div>
          <h2
            id="patient-entry-title"
            className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg"
          >
            {isAdmin
              ? "Patient registrations by staff"
              : "Your patient registrations"}
          </h2>
          <p className="text-xs text-slate-600 sm:text-sm">
            New patient profiles, not repeat visits.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-label="Loading patient registrations"
          className="mt-4 flex-1 space-y-2.5"
        >
          {Array.from({ length: 4 }, (_, idx) => (
            <div
              key={idx}
              className="h-12 rounded-xl bg-slate-100 motion-safe:animate-pulse"
            />
          ))}
        </div>
      ) : !data ? (
        <div className="mt-4 grid flex-1 min-h-[240px] place-items-center rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-600">
          Registrations are temporarily unavailable.
        </div>
      ) : !isAdmin ? (
        <dl className="mt-4 grid flex-1 grid-cols-2 content-start gap-2.5">
          {periods.map(({ value, label }) => (
            <div
              key={value}
              className={`rounded-xl border p-3.5 ${
                value === "today"
                  ? "border-clinic-line bg-clinic-soft"
                  : "border-slate-100 bg-slate-50/80"
              }`}
            >
              <dt className="text-xs font-medium text-slate-600">{label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {(data[0]?.[value] ?? 0).toLocaleString("en-BD")}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="mt-3.5 flex flex-1 flex-col">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Patient registration period"
              className="flex flex-wrap gap-1.5"
            >
              {periods.map(({ value, label }) => {
                const active = value === period;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPeriod(value)}
                    className={`min-h-8 cursor-pointer rounded-xl px-2.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clinic ${
                      active
                        ? "bg-clinic-hover text-white shadow-2xs"
                        : "bg-slate-100 text-slate-700 hover:bg-clinic-soft hover:text-clinic-ink"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <p
              aria-live="polite"
              className="rounded-full bg-clinic-soft px-2.5 py-1 text-xs font-semibold tabular-nums text-clinic-ink"
            >
              {total.toLocaleString("en-BD")} new{" "}
              {total === 1 ? "profile" : "profiles"}
            </p>
          </div>

          <div className="flex-1 min-h-[256px]">
            {rows.length === 0 ? (
              <div className="grid h-full min-h-[256px] place-items-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
                <div>
                  <span className="mx-auto mb-2 grid size-9 place-items-center rounded-xl bg-white text-slate-400 shadow-2xs">
                    <UsersRound aria-hidden size={17} />
                  </span>
                  <p className="text-sm font-medium text-slate-700">
                    No new profiles in this period
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Try selecting a wider timeframe above.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="max-h-[272px] divide-y divide-slate-100/90 overflow-y-auto rounded-xl border border-slate-100 bg-white">
                {rows.map((row, index) => {
                  const count = row[period];
                  const share =
                    topCount > 0
                      ? Math.max(10, Math.round((count / topCount) * 100))
                      : 0;
                  const palette =
                    STAFF_BAR_PALETTES[index % STAFF_BAR_PALETTES.length];
                  return (
                    <li
                      key={row.staffId}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 hover:bg-slate-50/80"
                    >
                      <span
                        aria-hidden
                        className={`grid size-8 shrink-0 place-items-center rounded-xl text-xs font-semibold ${palette.avatar}`}
                      >
                        {initials(row.staffName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-medium text-slate-800">
                            {row.staffName}
                          </span>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                            {count.toLocaleString("en-BD")}
                          </span>
                        </div>
                        <div
                          className={`mt-1.5 h-2 w-full overflow-hidden rounded-full ${palette.track}`}
                        >
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${palette.bar} transition-[width] duration-300 ease-out`}
                            style={{ width: `${share}%` }}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
