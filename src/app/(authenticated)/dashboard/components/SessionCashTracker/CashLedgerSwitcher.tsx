import { Baby, Building2 } from "lucide-react";
import type { CashLedger } from "./types";
import motion from "./cash-tracker-motion.module.css";

const ledgers = [
  { value: "general", label: "General", Icon: Building2 },
  { value: "hsi", label: "HSI Cash", Icon: Baby },
] as const;

export function CashLedgerSwitcher({ ledger, onSelect, compact }: {
  ledger: CashLedger;
  onSelect: (ledger: CashLedger) => void;
  compact: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Cash ledger"
      data-ledger={ledger}
      className={`${motion.switcher} mb-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 ${compact ? "sm:max-w-72" : ""}`}
    >
      <span aria-hidden="true" className={motion.thumb} />
      {ledgers.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={ledger === value}
          onClick={() => onSelect(value)}
          className={`flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-sm ${
            ledger !== value ? "text-slate-600 hover:text-slate-900"
              : value === "hsi" ? "text-clinic-hsi-ink" : "text-slate-950"
          }`}
        >
          <Icon aria-hidden size={15} className="shrink-0" />
          {label}
        </button>
      ))}
    </div>
  );
}
