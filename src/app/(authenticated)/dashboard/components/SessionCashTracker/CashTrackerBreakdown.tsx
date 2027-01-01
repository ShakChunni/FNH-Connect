"use client";

import { BedDouble, Building2 } from "lucide-react";
import type { DepartmentActivity } from "./types";

const taka = (amount: number) => amount.toLocaleString("en-BD", { maximumFractionDigits: 2 });
const sum = (rows: DepartmentActivity[], key: "admissionFees" | "discharge" | "totalCollected") =>
  rows.reduce((total, row) => total + (row[key] ?? 0), 0);

const moneyCell = "whitespace-nowrap px-2 py-2.5 text-right tabular-nums";
const splitCell = `${moneyCell} hidden @[30rem]:table-cell`;

/** Nothing to show reads better as a dash than as a column of zeros. */
function Money({ amount }: { amount: number }) {
  return amount > 0 ? <>{taka(amount)}</> : <span className="text-slate-400">–</span>;
}

function PatientCount({ count }: { count: number }) {
  if (count === 0) return <span className="px-2 text-slate-400">–</span>;
  return (
    <span className="inline-flex min-w-9 items-center justify-center gap-1 rounded-full bg-clinic-soft px-2 py-0.5 text-xs font-semibold text-clinic-ink">
      <BedDouble aria-hidden size={12} /> {count.toLocaleString("en-BD")}
    </span>
  );
}

/** Stands in for the two split columns where the card is too narrow for them. */
function MoneySplit({ fee, discharge }: { fee: number; discharge: number }) {
  return (
    <span className="mt-0.5 block font-normal leading-5 text-slate-600 @[30rem]:hidden">
      <span className="block">Admission {taka(fee)}</span>
      <span className="block">Discharge {taka(discharge)}</span>
    </span>
  );
}

/** Patients admitted and money collected in each department, for the chosen filters. */
export function CashTrackerBreakdown({
  departmentBreakdown: rows,
  admittedPatientCount,
}: {
  departmentBreakdown: DepartmentActivity[];
  admittedPatientCount: number;
}) {
  return (
    <section aria-labelledby="department-activity-title" className="@container mb-3">
      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <div className="flex items-center gap-2.5 px-3 py-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-clinic-soft text-clinic-ink">
            <Building2 aria-hidden size={16} />
          </span>
          <div className="min-w-0">
            <h3 id="department-activity-title" className="text-sm font-semibold text-slate-900">
              By department
            </h3>
            <p className="text-xs text-slate-600">Patients admitted, and money collected before refunds (BDT)</p>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="border-t border-slate-100 bg-slate-50 px-3 py-5 text-center text-xs text-slate-600">
            No patients admitted and no money collected for these filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 font-semibold text-slate-700">
                <tr>
                  <th scope="col" className="px-3 py-2">Department</th>
                  <th scope="col" className="px-2 py-2 text-center">Patients</th>
                  <th scope="col" className={`${splitCell} py-2`}>Admission fee</th>
                  <th scope="col" className={`${splitCell} py-2`}>Discharge</th>
                  <th scope="col" className={`${moneyCell} py-2 pr-3`}>Collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const fee = row.admissionFees ?? 0;
                  const discharge = row.discharge ?? 0;
                  return (
                    <tr key={row.departmentId} className="transition-colors hover:bg-slate-50">
                      <th scope="row" className="px-3 py-2.5 font-medium text-slate-800">
                        {row.departmentName}
                        {fee + discharge > 0 && (
                          <MoneySplit fee={fee} discharge={discharge} />
                        )}
                      </th>
                      <td className="px-2 py-2.5 text-center">
                        <PatientCount count={row.admittedPatientCount ?? 0} />
                      </td>
                      <td className={`${splitCell} text-slate-700`}><Money amount={fee} /></td>
                      <td className={`${splitCell} text-slate-700`}><Money amount={discharge} /></td>
                      <td className={`${moneyCell} pr-3 font-semibold text-slate-900`}>
                        <Money amount={row.totalCollected} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <tr>
                  <th scope="row" className="px-3 py-2.5">
                    Total
                    <MoneySplit fee={sum(rows, "admissionFees")} discharge={sum(rows, "discharge")} />
                  </th>
                  <td className="px-2 py-2.5 text-center">
                    <PatientCount count={admittedPatientCount} />
                  </td>
                  <td className={splitCell}>{taka(sum(rows, "admissionFees"))}</td>
                  <td className={splitCell}>{taka(sum(rows, "discharge"))}</td>
                  <td className={`${moneyCell} pr-3`}>{taka(sum(rows, "totalCollected"))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export default CashTrackerBreakdown;
