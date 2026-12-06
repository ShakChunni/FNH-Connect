import type { CashLedger } from "./types";
import motion from "./cash-tracker-motion.module.css";

const metrics = [
  { surface: "border-slate-200 bg-slate-100", fill: "bg-slate-200" },
  { surface: "border-emerald-100 bg-emerald-50/70", fill: "bg-emerald-100" },
  { surface: "border-rose-100 bg-rose-50/70", fill: "bg-rose-100" },
  { surface: "border-slate-200 bg-slate-50", fill: "bg-slate-200" },
];

export function CashTrackerSkeleton({ ledger, admin, team }: {
  ledger: CashLedger;
  admin: boolean;
  team: boolean;
}) {
  const net = ledger === "hsi" ? { surface: "border-clinic-hsi-line bg-clinic-hsi-soft", fill: "bg-clinic-hsi-tint" } : metrics[0];
  const placeholders = admin ? [net, ...metrics.slice(1)] : [...metrics.slice(1, 3)];

  return (
    <div role="status" className="mb-3 space-y-3">
      <span className="sr-only">Loading {ledger === "hsi" ? "HSI Center" : "General"} cash…</span>
      <div aria-hidden="true" className="space-y-3">
        <div className={`grid grid-cols-2 gap-2 ${admin ? "sm:grid-cols-4 sm:gap-3" : ""}`}>
          {!admin && (
            <div className={`${motion.shimmer} col-span-2 space-y-2 rounded-2xl border px-3.5 py-4 ${net.surface}`}>
              <div className={`h-3 w-24 rounded ${net.fill}`} />
              <div className={`h-6 w-28 rounded-md ${net.fill}`} />
            </div>
          )}
          {placeholders.map(({ surface, fill }, index) => (
            <div key={index} className={`${motion.shimmer} min-w-0 space-y-2 rounded-2xl border px-3 py-3 sm:px-4 ${surface}`}>
              <div className={`h-3 w-16 max-w-full rounded ${fill}`} />
              <div className={`h-5 w-20 max-w-full rounded-md ${fill}`} />
            </div>
          ))}
        </div>
        {(team || ledger === "general") && (
          <div className={`${motion.shimmer} space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50 px-3 py-3`}>
            <div className="h-3 w-24 rounded bg-slate-200" />
            {[0, 1].map(row => (
              <div key={row} className="flex items-center justify-between gap-3 rounded-xl bg-white px-2.5 py-2">
                <div className="h-3 w-28 max-w-1/2 rounded bg-slate-200" />
                <div className="h-3 w-14 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
