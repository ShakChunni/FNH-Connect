"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, Stethoscope } from "lucide-react";
import { DURATION, SPRING, tween } from "@/lib/motion";
import type { AdmissionBreakdownStats } from "../types";

const periods = [
  { value: "today", label: "Today" },
  { value: "last7Days", label: "7 days" },
  { value: "last30Days", label: "30 days" },
  { value: "allTime", label: "All time" },
] as const;

type Period = (typeof periods)[number]["value"];
type GroupBy = "doctor" | "department";

const modes = [
  { value: "doctor" as const, label: "By Doctor", Icon: Stethoscope },
  { value: "department" as const, label: "By Department", Icon: Building2 },
] as const;

function initials(name: string) {
  const cleaned = name
    .replace(/^(associate\s+prof\.?|asst\.?\s+prof\.?|assistant\s+prof\.?|asst\.?\s+director|prof\.?|dr\.?)\s+/gi, "")
    .replace(/^dr\.?\s+/i, "")
    .trim();
  const parts = (cleaned || name).split(/\s+/);
  return `${parts[0]?.[0] ?? ""}${parts.length > 1 ? parts.at(-1)?.[0] ?? "" : ""}`.toUpperCase();
}

export function AdmissionBreakdownCard({
  data,
  isLoading,
}: {
  data?: AdmissionBreakdownStats;
  isLoading: boolean;
}) {
  const [groupBy, setGroupBy] = useState<GroupBy>("doctor");
  const [period, setPeriod] = useState<Period>("today");

  const sourceRows = groupBy === "doctor" ? data?.byDoctor : data?.byDepartment;
  const rows =
    sourceRows
      ?.filter((item) => item[period] > 0)
      .sort((a, b) => b[period] - a[period] || a.name.localeCompare(b.name)) ?? [];
  const total = rows.reduce((sum, row) => sum + row[period], 0);
  const topCount = rows[0]?.[period] ?? 0;
  const HeaderIcon = groupBy === "doctor" ? Stethoscope : Building2;

  return (
    <section
      aria-labelledby="admission-breakdown-title"
      aria-busy={isLoading}
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-clinic-soft text-clinic-ink">
            <HeaderIcon aria-hidden size={18} />
          </span>
          <div className="min-w-0">
            <h2
              id="admission-breakdown-title"
              className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg"
            >
              Patients admitted
            </h2>
            <p className="text-xs text-slate-600 sm:text-sm">
              {groupBy === "doctor"
                ? "Admissions grouped by attending doctor."
                : "Admissions grouped by department."}
            </p>
          </div>
        </div>

        {/* Doctor / Department Slider */}
        <div
          role="tablist"
          aria-label="Group admissions by"
          className="grid grid-cols-2 gap-1 rounded-xl border border-clinic-line/70 bg-slate-100/90 p-1 w-full sm:w-auto"
        >
          {modes.map(({ value, label, Icon }) => {
            const active = groupBy === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setGroupBy(value)}
                className={`relative inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active ? "text-clinic-ink" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dashboard-admission-breakdown-pill"
                    transition={SPRING}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg border border-clinic-line/80 bg-white shadow-2xs"
                  />
                )}
                <Icon aria-hidden size={13} className="relative z-10 shrink-0" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-label="Loading admissions breakdown"
          className="mt-4 h-28 rounded-xl bg-slate-100 motion-safe:animate-pulse"
        />
      ) : !data ? (
        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          Admission totals are unavailable. Try refreshing the dashboard.
        </p>
      ) : (
        <>
          <div
            role="group"
            aria-label="Admission period"
            className="my-3 flex flex-wrap gap-1.5"
          >
            {periods.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === period}
                onClick={() => setPeriod(value)}
                className={`min-h-9 rounded-xl px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clinic ${
                  value === period
                    ? "bg-clinic-hover text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-clinic-soft"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <p aria-live="polite" className="mb-2 text-xs font-semibold text-clinic-ink">
            {total.toLocaleString("en-BD")} {total === 1 ? "admission" : "admissions"}
          </p>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${groupBy}-${period}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={tween(DURATION.fast)}
            >
              {rows.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                  No admissions recorded in this period.
                </p>
              ) : (
                <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100">
                  {rows.map((row) => {
                    const count = row[period];
                    const share = topCount > 0 ? Math.max(8, Math.round((count / topCount) * 100)) : 0;
                    return (
                      <li
                        key={row.id}
                        className="flex items-center gap-2.5 px-3 py-2.5 text-sm"
                      >
                        <span
                          aria-hidden
                          className="grid size-7 shrink-0 place-items-center rounded-full bg-clinic-soft text-xs font-semibold text-clinic-ink"
                        >
                          {groupBy === "doctor" ? (
                            initials(row.name)
                          ) : (
                            <Building2 size={13} />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-slate-800">
                            {row.name}
                          </span>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-clinic/75 transition-[width] duration-200 ease-standard"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                          {count.toLocaleString("en-BD")}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </section>
  );
}

export default AdmissionBreakdownCard;
