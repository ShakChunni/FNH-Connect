"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ArrowLeftRight, ArrowUpRight, Baby, Building2, RefreshCw, Wallet } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/axios";
import { formatBDT } from "@/lib/timezone";
import { useAuth } from "@/app/AuthContext";
import type { CashHandoverPeriod, getCashHandover } from "@/services/cashHandover";

type Handover = Awaited<ReturnType<typeof getCashHandover>>;
type Ledger = NonNullable<Handover["general"]>;
const periods: Array<{ value: CashHandoverPeriod; name: string }> = [
  { value: "active", name: "Open shifts" }, { value: "today", name: "Started today" }, { value: "last7days", name: "Last 7 days" },
];
const formatter = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", currencyDisplay: "narrowSymbol", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const money = (value: number) => formatter.format(value);

function LedgerCard({ side, data }: { side: "general" | "hsi"; data: Ledger }) {
  const hsi = side === "hsi";
  const Icon = hsi ? Baby : Building2;
  const stats = [
    { label: "Collections", value: data.collected }, { label: "Refunds", value: data.refunded },
    { label: hsi ? "Net moved in" : "Net moved out", value: data.transferred },
  ];
  return <section aria-label={hsi ? "HSI Center ledger" : "General ledger"} className="min-w-0 overflow-hidden rounded-[1.7rem] border border-slate-200 bg-white shadow-sm">
    <div className={`p-5 sm:p-6 ${hsi ? "bg-emerald-950 text-emerald-50" : "bg-slate-900 text-slate-50"}`}>
      <div className="flex items-center gap-3"><span className="rounded-xl bg-white/15 p-2.5"><Icon size={20} /></span><div><h2 className="text-lg font-semibold">{hsi ? "HSI Center" : "General"}</h2><p className="text-xs text-white/70">{data.shifts.length} {data.shifts.length === 1 ? "shift" : "shifts"} in view</p></div></div>
      <p className="mt-5 text-sm text-white/80">Expected cash</p>
      <p className="mt-0.5 text-3xl font-semibold tabular-nums tracking-tight">{money(data.expected)}</p>
    </div>
    <dl className="grid grid-cols-3 gap-3 border-b border-slate-100 p-4 sm:p-5">
      {stats.map(stat => <div key={stat.label} className="min-w-0"><dt className="text-xs font-medium text-slate-600">{stat.label}</dt><dd className="mt-1 break-words text-sm font-semibold tabular-nums text-slate-900 sm:text-base">{money(stat.value)}</dd></div>)}
    </dl>
    {data.transferred !== 0 && <p className="px-5 pt-3 text-xs text-slate-600">Transfers are already reflected in the totals above.</p>}
    <div className="space-y-2 p-4 sm:p-5">
      {data.shifts.length === 0 && <p className="text-sm text-slate-600">No shifts in this period.</p>}
      {data.shifts.map(shift => <details key={shift.id} className="rounded-xl border border-slate-200 px-3 py-2.5">
        <summary className="cursor-pointer text-sm font-medium text-slate-800"><span>Shift #{shift.id}</span> <span className="ml-1 text-xs font-normal text-slate-500">{shift.active ? "Open" : "Closed"} · {formatBDT(shift.start, "MMM dd, hh:mm a")}</span></summary>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 sm:grid-cols-3">
          {[{ label: "Opening", value: shift.opening }, { label: "Expected", value: shift.expected }, { label: "Net transferred", value: shift.transferred }, ...(shift.closing !== null ? [{ label: "Closing", value: shift.closing }, { label: "Variance", value: shift.variance ?? 0 }] : [])].map(({ label, value }) => <div key={label}><dt>{label}</dt><dd className="font-medium text-slate-900">{money(value)}</dd></div>)}
        </dl>
      </details>)}
    </div>
  </section>;
}

export default function CashHandoverPage() {
  const { user, portal } = useAuth();
  const [period, setPeriod] = useState<CashHandoverPeriod>("active");
  const snapshot = useQuery({
    enabled: !!user,
    queryKey: ["cash-handover", user?.id, period],
    queryFn: async () => (await api.get<{ data: Handover }>("/cash-handover", { params: { period } })).data.data,
    refetchOnWindowFocus: true,
    retry: (count, error) => count < 1 && (!isAxiosError(error) || (error.response?.status ?? 500) >= 500),
  });
  const error = isAxiosError(snapshot.error) ? snapshot.error.response?.data?.error : undefined;
  return <div className="bg-fnh-porcelain px-2 pb-6 sm:px-4">
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      <header className="rounded-[1.8rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-teal-800"><Wallet size={15} /> Front desk</div><h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Cash handover</h1><p className="mt-2 max-w-xl text-sm text-slate-600">Review your shift cash before handover. General and HSI keep separate balances.</p></div>
          <button type="button" onClick={() => void snapshot.refetch()} disabled={snapshot.isFetching} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={15} className={snapshot.isFetching ? "motion-safe:animate-spin" : ""} /> Refresh</button>
        </div>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Shift period">{periods.map(option => <button type="button" key={option.value} aria-pressed={period === option.value} onClick={() => setPeriod(option.value)} className={`min-h-10 rounded-xl px-3 text-sm font-medium ${period === option.value ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-700 hover:bg-slate-50"}`}>{option.name}</button>)}</div>
        <p className="mt-3 text-xs text-slate-500">{period === "active" ? "Includes open shifts that started before today." : "Shifts are grouped by when they started, in Bangladesh time."}</p>
      </header>
      {snapshot.isPending && <p role="status" className="rounded-2xl bg-white p-6 text-sm text-slate-600">Loading cash balances…</p>}
      {snapshot.isError && <p role="alert" className="rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">{typeof error === "string" ? error : "Could not load cash balances. Use Refresh to try again."}</p>}
      {snapshot.data && <>
        <div className={`grid gap-4 sm:gap-5 ${snapshot.data.general && snapshot.data.hsi ? "md:grid-cols-2" : ""}`}>
          {snapshot.data.general && <LedgerCard side="general" data={snapshot.data.general} />}
          {snapshot.data.hsi && <LedgerCard side="hsi" data={snapshot.data.hsi} />}
        </div>
        <section className="rounded-[1.7rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-3"><ArrowLeftRight aria-hidden size={20} className="text-teal-700" /><div><h2 className="font-semibold text-slate-950">Transfers between ledgers</h2><p className="text-sm text-slate-600">Select an entry to see the receipt reference and affected shifts.</p></div></div>
          {!snapshot.data.transfers.length && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No transferred cash in these shifts.</p>}
          <div className="space-y-2">{snapshot.data.transfers.map(transfer => <details key={transfer.id} className="rounded-xl border border-slate-200 p-3 text-sm">
            <summary className="cursor-pointer font-medium text-slate-900"><span className="ml-1">{transfer.original} · {transfer.kind}</span><span className="float-right ml-2 font-semibold tabular-nums">{money(transfer.amount)}</span></summary>
            <div className="mt-3 space-y-1 text-slate-600"><p>This {transfer.kind.toLowerCase()} moved from General to HSI. No second payment was taken.</p><p>Recorded {formatBDT(transfer.at, "MMM dd, yyyy hh:mm a")}</p>{transfer.generalShift && <p>General shift #{transfer.generalShift}</p>}{transfer.hsiShift && <p>HSI shift #{transfer.hsiShift} · {transfer.caseNumber} · {transfer.receipt}</p>}</div>
          </details>)}</div>
          {snapshot.data.transferCount > snapshot.data.transfers.length && <p className="mt-2 text-xs text-slate-600">Showing the latest {snapshot.data.transfers.length} of {snapshot.data.transferCount} movements. All movements are included in the totals.</p>}
        </section>
      </>}
      <Link className="inline-flex items-center gap-1 text-sm font-medium text-teal-800 underline-offset-4 hover:underline" href={portal === "infertility" ? "/infertility" : "/dashboard"}>Back to {portal === "infertility" ? "HSI Center" : "General dashboard"} <ArrowUpRight size={15} /></Link>
    </div>
  </div>;
}
