import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Clock3,
  Receipt,
  RefreshCw,
  Scale,
} from "lucide-react";
import type { CashTrackingSummary } from "../types";
import motion from "@/components/ui/icon-motion.module.css";

const money = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function CashLedgerHeader({
  refreshing,
  onRefresh,
}: {
  refreshing: boolean;
  onRefresh: () => void;
}) {
  return (
    <header className="clinic-page-heading relative isolate overflow-hidden rounded-2xl border border-clinic-line px-4 py-5 shadow-xs sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-semibold tracking-tight text-slate-950 sm:text-3xl">
            HSI Center cash tracking
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review HSI Center staff shifts, collections and refunds.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className={`${motion.trigger} mt-0.5 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-colors hover:border-clinic-line hover:bg-clinic-soft hover:text-clinic-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clinic disabled:opacity-60`}
        >
          <RefreshCw
            aria-hidden
            className={`${motion.icon} ${motion.iconRotate} size-4 ${refreshing ? "motion-safe:animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>
    </header>
  );
}

export function CashLedgerOverview({
  summary,
  period,
  loading,
  updating = false,
}: {
  summary?: CashTrackingSummary;
  period: string;
  loading: boolean;
  updating?: boolean;
}) {
  const cash = (value?: number) =>
    value === undefined ? "—" : money.format(value);
  const number = (value?: number) =>
    value === undefined ? "—" : value.toLocaleString("en-BD");
  const metrics = [
    {
      label: "Shifts",
      icon: Clock3,
      tone: "bg-sky-50 text-sky-800",
      value: number(summary?.totalShifts),
      detail: summary
        ? `${number(summary.activeShiftsCount)} open · ${number(summary.closedShiftsCount)} closed`
        : "Open and closed shifts",
    },
    {
      label: "Ledger entries",
      icon: Receipt,
      tone: "bg-clinic-soft text-clinic-ink",
      value: number(summary && summary.payments + summary.cashMovements),
      detail: summary
        ? `${number(summary.payments)} payments · ${number(summary.cashMovements)} movements`
        : "Payments and movements",
    },
    {
      label: "Recorded variance",
      icon: Scale,
      tone: "bg-amber-50 text-amber-900",
      value: cash(summary?.totalVariance),
      detail: "Counted cash minus expected cash",
    },
  ];

  return (
    <section
      aria-labelledby="hsi-cash-ledger-totals"
      aria-busy={loading || updating}
      className="space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id="hsi-cash-ledger-totals"
          className="text-base font-semibold tracking-tight text-slate-950 sm:text-lg"
        >
          All matching shifts
        </h2>
        <p className="text-xs font-medium text-slate-600">
          {period} · Totals across every page
        </p>
      </div>
      <div
        className={`grid min-w-0 gap-3 transition-opacity duration-150 @[48rem]:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] ${
          updating ? "opacity-65" : "opacity-100"
        }`}
      >
        <dl
          className={`${motion.trigger} min-w-0 rounded-2xl bg-[#243757] p-4 text-white shadow-xs sm:p-5`}
        >
          <div>
            <dt className="flex items-center gap-2 text-sm font-medium text-[#dbe7fa]">
              <Banknote aria-hidden className={`${motion.icon} size-[18px]`} />
              Net cash
            </dt>
            <dd
              className={`mt-1.5 text-3xl font-semibold tracking-tight break-words tabular-nums sm:text-4xl ${(summary?.netCash ?? 0) < 0 ? "text-rose-200" : ""}`}
            >
              {loading ? (
                <span
                  className="block h-9 w-24 rounded-lg bg-white/15 motion-safe:animate-pulse"
                  aria-label="Loading amounts"
                />
              ) : (
                cash(summary?.netCash)
              )}
            </dd>
          </div>
          <div className="mt-4 grid grid-cols-2 divide-x divide-[#c9d9f3]/20 border-t border-[#c9d9f3]/20 pt-3">
            <div className="min-w-0 pr-2">
              <dt className="flex items-center gap-1.5 text-xs text-[#dbe7fa]/90">
                <ArrowDownLeft aria-hidden size={14} /> Collected
              </dt>
              <dd className="mt-0.5 text-sm font-semibold break-words tabular-nums sm:text-base">
                {cash(summary?.totalCollected)}
              </dd>
            </div>
            <div className="min-w-0 pl-3">
              <dt className="flex items-center gap-1.5 text-xs text-[#dbe7fa]/90">
                <ArrowUpRight aria-hidden size={14} /> Refunded
              </dt>
              <dd className="mt-0.5 text-sm font-semibold break-words tabular-nums sm:text-base">
                {cash(summary?.totalRefunded)}
              </dd>
            </div>
          </div>
        </dl>
        <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-3.5 shadow-xs sm:px-4">
          {metrics.map(({ label, icon: Icon, tone, value, detail }) => (
            <div
              key={label}
              className={`${motion.trigger} flex items-center gap-2.5 py-2.5 sm:py-3`}
            >
              <span
                className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}
              >
                <Icon aria-hidden className={`${motion.icon} size-4`} />
              </span>
              <div className="min-w-0 flex-1">
                <dt className="text-xs font-semibold text-slate-900 sm:text-sm">
                  {label}
                </dt>
                <p className="text-xs text-slate-600">{detail}</p>
              </div>
              <dd className="min-w-0 text-right text-sm font-semibold break-words tabular-nums text-slate-900 sm:text-base">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
