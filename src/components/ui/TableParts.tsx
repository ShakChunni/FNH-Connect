import React from "react";
import { ArrowUpRight } from "lucide-react";

/** Title bar above a list, with a short hint on what the rows do. */
export function TableTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-100 bg-white px-3 py-2.5 sm:px-4">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      <p className="text-xs text-slate-600">{hint}</p>
    </div>
  );
}

/** Patient name that opens the overview. */
export function PatientNameButton({ name, onClick }: { name: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={(event) => {
        // Some rows open the overview themselves.
        event.stopPropagation();
        onClick?.();
      }}
      className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md text-left font-semibold text-slate-900 transition-colors hover:text-clinic-ink hover:underline"
    >
      {name} <ArrowUpRight aria-hidden size={13} className="shrink-0 text-clinic-ink" />
    </button>
  );
}

const actionShape =
  "flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg shadow-sm transition-colors";

/** Icon buttons inside a row: the main action is solid, the rest are soft. */
export const tableAction = {
  primary: `${actionShape} bg-fnh-navy text-white hover:bg-fnh-navy-dark`,
  /** The HSI portal's blue. */
  accent: `${actionShape} bg-fnh-blue text-white hover:bg-fnh-blue-dark`,
  soft: `${actionShape} bg-slate-100 text-slate-700 hover:bg-slate-200`,
};
