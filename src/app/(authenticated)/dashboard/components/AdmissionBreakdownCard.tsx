"use client";

import { useState, type ComponentType } from "react";
import {
  Activity,
  Award,
  Baby,
  BedDouble,
  BriefcaseMedical,
  Building2,
  ClipboardPlus,
  Cross,
  HeartPulse,
  Microscope,
  Pill,
  ShieldPlus,
  Stethoscope,
  UserRoundCheck,
} from "lucide-react";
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

const DOCTOR_ICONS: readonly ComponentType<{ size?: number; className?: string }>[] = [
  Stethoscope,
  HeartPulse,
  Award,
  Activity,
  BriefcaseMedical,
  ShieldPlus,
  ClipboardPlus,
  UserRoundCheck,
  Microscope,
  Cross,
];

interface RowPalette {
  iconBg: string;
  barGradient: string;
  trackBg: string;
  countText: string;
}

const ROW_PALETTES: readonly RowPalette[] = [
  {
    iconBg: "bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200/70",
    barGradient: "from-teal-500 via-teal-500 to-emerald-400",
    trackBg: "bg-teal-50/90",
    countText: "text-teal-900",
  },
  {
    iconBg: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200/70",
    barGradient: "from-sky-500 via-sky-500 to-cyan-400",
    trackBg: "bg-sky-50/90",
    countText: "text-sky-900",
  },
  {
    iconBg: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200/70",
    barGradient: "from-indigo-500 via-indigo-500 to-blue-400",
    trackBg: "bg-indigo-50/90",
    countText: "text-indigo-900",
  },
  {
    iconBg: "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200/70",
    barGradient: "from-violet-500 via-violet-500 to-purple-400",
    trackBg: "bg-violet-50/90",
    countText: "text-violet-900",
  },
  {
    iconBg: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70",
    barGradient: "from-amber-500 via-amber-500 to-orange-400",
    trackBg: "bg-amber-50/90",
    countText: "text-amber-900",
  },
  {
    iconBg: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/70",
    barGradient: "from-rose-500 via-rose-500 to-pink-400",
    trackBg: "bg-rose-50/90",
    countText: "text-rose-900",
  },
  {
    iconBg: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70",
    barGradient: "from-emerald-500 via-emerald-500 to-teal-400",
    trackBg: "bg-emerald-50/90",
    countText: "text-emerald-900",
  },
  {
    iconBg: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200/70",
    barGradient: "from-blue-600 via-blue-500 to-indigo-400",
    trackBg: "bg-blue-50/90",
    countText: "text-blue-900",
  },
];

function getDoctorIcon(index: number) {
  return DOCTOR_ICONS[index % DOCTOR_ICONS.length];
}

function getDepartmentIcon(name: string) {
  const lower = name.toLowerCase();
  if (/gyn|obstet|matern|pediat|child|baby|infert/.test(lower)) return Baby;
  if (/cardio|heart|icu|ccu|nicu/.test(lower)) return HeartPulse;
  if (/surg|ortho|ot\b|operat|emerg/.test(lower)) return Activity;
  if (/path|lab|diag/.test(lower)) return Microscope;
  if (/med|pharma|internal/.test(lower)) return Pill;
  if (/ward|cabin|bed|general/.test(lower)) return BedDouble;
  return Building2;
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
      className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-[999_1_11rem] items-center gap-2.5">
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
            <p className="truncate text-xs text-slate-600 sm:text-sm">
              {groupBy === "doctor" ? "Grouped by doctor" : "Grouped by department"}
            </p>
          </div>
        </div>

        {/* Both halves take the width of the longer label, so the white pill always
            covers its text. On narrow cards the switch gets its own full row. */}
        <div
          role="tablist"
          aria-label="Group admissions by"
          className="relative isolate grid flex-[1_0_auto] grid-cols-2 rounded-xl border border-slate-200/80 bg-slate-100/90 p-1"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg border border-clinic-line/80 bg-white shadow-2xs transition-transform duration-200 ease-[cubic-bezier(.22,.85,.32,1)]"
            style={{
              transform:
                groupBy === "department"
                  ? "translateX(100%)"
                  : "translateX(0%)",
            }}
          />
          {modes.map(({ value, label, Icon }) => {
            const active = groupBy === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setGroupBy(value)}
                className={`relative z-10 inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-clinic sm:text-[13px] ${
                  active
                    ? "text-clinic-ink"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon aria-hidden size={14} className="shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-label="Loading admissions breakdown"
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
          Admission totals are temporarily unavailable.
        </div>
      ) : (
        <div className="mt-3.5 flex flex-1 flex-col">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Admission period"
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
              {total.toLocaleString("en-BD")}{" "}
              {total === 1 ? "admission" : "admissions"}
            </p>
          </div>

          <div className="flex-1 min-h-[256px]">
            {rows.length === 0 ? (
              <div className="grid h-full min-h-[256px] place-items-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
                <div>
                  <span className="mx-auto mb-2 grid size-9 place-items-center rounded-xl bg-white text-slate-400 shadow-2xs">
                    <HeaderIcon aria-hidden size={17} />
                  </span>
                  <p className="text-sm font-medium text-slate-700">
                    No admissions in this period
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Switch the timeframe above to see earlier admissions.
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
                  const palette = ROW_PALETTES[index % ROW_PALETTES.length];
                  const RowIcon =
                    groupBy === "doctor"
                      ? getDoctorIcon(index)
                      : getDepartmentIcon(row.name);

                  return (
                    <li
                      key={`${groupBy}-${row.id}`}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 hover:bg-slate-50/80"
                    >
                      <span
                        aria-hidden
                        className={`grid size-8 shrink-0 place-items-center rounded-xl ${palette.iconBg}`}
                      >
                        <RowIcon size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-medium text-slate-800">
                            {row.name}
                          </span>
                          <span
                            className={`shrink-0 text-sm font-semibold tabular-nums ${palette.countText}`}
                          >
                            {count.toLocaleString("en-BD")}
                          </span>
                        </div>
                        <div
                          className={`mt-1.5 h-2 w-full overflow-hidden rounded-full ${palette.trackBg}`}
                        >
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${palette.barGradient} transition-[width] duration-300 ease-out`}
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

export default AdmissionBreakdownCard;
