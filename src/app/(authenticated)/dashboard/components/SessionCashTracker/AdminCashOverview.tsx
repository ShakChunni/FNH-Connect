import { ArrowUpRight, Banknote, BedDouble, ClipboardList, TrendingDown, TrendingUp } from "lucide-react";
import type { ReceptionistCashRow, SessionCashData } from "./types";

const currency = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function AdminCashTotals({ data, showAdmitted }: { data: SessionCashData; showAdmitted: boolean }) {
  const metrics = [
    { label: "Net collection", value: currency.format(data.netCash), icon: Banknote, colour: "bg-slate-900 text-white" },
    { label: "Collected", value: currency.format(data.totalCollected), icon: TrendingUp, colour: "border-emerald-100 bg-emerald-50/60 text-emerald-900" },
    { label: "Refunded", value: currency.format(data.totalRefunded), icon: TrendingDown, colour: "border-rose-100 bg-rose-50/60 text-rose-900" },
    { label: "Collection entries", value: data.transactionCount.toLocaleString("en-BD"), icon: ClipboardList, colour: "border-slate-200 bg-slate-50 text-slate-800" },
    ...(showAdmitted ? [{ label: "Patients admitted", value: data.admittedPatientCount.toLocaleString("en-BD"), icon: BedDouble, colour: "border-clinic-line bg-clinic-soft text-clinic-ink" }] : []),
  ];

  return (
    <dl className={`mb-3 grid grid-cols-2 gap-2 sm:gap-3 ${showAdmitted ? "xl:grid-cols-5 max-xl:[&>:first-child]:col-span-2" : "sm:grid-cols-4"}`}>
      {metrics.map(({ label, value, icon: Icon, colour }) => (
        <div key={label} className={`min-w-0 rounded-2xl border border-transparent px-3 py-3 sm:px-4 ${colour}`}>
          <dt className="flex items-center gap-1.5 text-xs font-medium">
            <Icon aria-hidden className="size-3.5 shrink-0 opacity-75" /> {label}
          </dt>
          <dd className="mt-1.5 whitespace-nowrap text-base min-[390px]:text-lg font-semibold tracking-tight tabular-nums sm:text-xl">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ReceptionistCashBreakdown({ rows, showAdmitted, onSelect }: {
  rows: ReceptionistCashRow[];
  showAdmitted: boolean;
  onSelect: (staffId: number) => void;
}) {
  const hasActivity = (row: ReceptionistCashRow) => row.transactionCount > 0 || row.totalRefunded !== 0;
  const staff = [...rows].sort((a, b) => Number(hasActivity(b)) - Number(hasActivity(a)) ||
    Number(b.hasOpenShift) - Number(a.hasOpenShift) || a.fullName.localeCompare(b.fullName));
  const openCount = rows.filter(row => row.hasOpenShift).length;

  return (
    <div className="mb-3 overflow-hidden rounded-2xl border border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">By receptionist</h3>
          <p className="text-xs text-slate-600">Select a name to see their shifts and print their report.</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
          {openCount} {openCount === 1 ? "person" : "people"} with an open shift
        </span>
      </div>
      {staff.length === 0 ? (
        <p className="border-t border-slate-100 bg-slate-50 px-3 py-4 text-sm text-slate-600 sm:px-4">
          No receptionists to display for this period.
        </p>
      ) : (
        <div className="max-h-80 overflow-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="sticky top-0 z-10 bg-slate-100 text-xs font-semibold text-slate-700">
              <tr>
                <th scope="col" className="px-3 py-2 sm:px-4">Receptionist</th>
                {showAdmitted && <th scope="col" className="px-2 py-2 text-right">Patients</th>}
                <th scope="col" className="hidden px-2 py-2 text-right sm:table-cell">Collected</th>
                <th scope="col" className="hidden px-2 py-2 text-right sm:table-cell">Refunded</th>
                <th scope="col" className="px-3 py-2 text-right sm:px-4">Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map(row => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <th scope="row" className="px-3 py-2 font-normal sm:px-4">
                    <button type="button" onClick={() => onSelect(row.id)} className="group inline-flex min-h-8 items-center gap-1.5 rounded text-left font-semibold text-slate-900 hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                      {row.fullName} <ArrowUpRight aria-hidden className="size-3.5 shrink-0 text-slate-500 group-hover:text-teal-800" />
                    </button>
                    <div className="flex flex-wrap gap-x-2 gap-y-0.5 pb-0.5 text-xs text-slate-600">
                      {row.hasOpenShift && <span className="font-medium text-emerald-800">Shift open</span>}
                      {!row.isActive && <span>Inactive account</span>}
                      {!hasActivity(row) ? <span>No cash activity</span> :
                        <span>{row.transactionCount > 0 ? `${row.transactionCount} collection ${row.transactionCount === 1 ? "entry" : "entries"}` : "Refunds only"}</span>}
                    </div>
                    {hasActivity(row) && <div className="text-xs leading-5 text-slate-600 sm:hidden">
                      <span className="mr-2 inline-block">{currency.format(row.totalCollected)} collected</span>
                      {!!row.totalRefunded && <span className="inline-block">{currency.format(row.totalRefunded)} refunded</span>}
                    </div>}
                  </th>
                  {showAdmitted && <td className="px-2 py-2 text-right font-semibold tabular-nums text-clinic-ink">{(row.admittedPatientCount ?? 0).toLocaleString("en-BD")}</td>}
                  <td className="hidden whitespace-nowrap px-2 py-2 text-right tabular-nums text-slate-700 sm:table-cell">{currency.format(row.totalCollected)}</td>
                  <td className="hidden whitespace-nowrap px-2 py-2 text-right tabular-nums text-slate-700 sm:table-cell">{currency.format(row.totalRefunded)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-slate-900 sm:px-4">{currency.format(row.netCash)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
