"use client";

import { useAuth } from "@/app/AuthContext";
import { getRoleDisplayName } from "@/lib/roles";

export default function Header() {
  const { user, portal } = useAuth();

  if (!user) return null;

  const isInfertility = portal === "infertility";

  return (
    <header className="hidden items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-8 py-3 text-slate-900 backdrop-blur-xs lg:flex">
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          aria-hidden
          className="relative flex size-2.5 shrink-0 items-center justify-center"
        >
          <span className="size-2 rounded-full bg-clinic ring-4 ring-clinic-tint" />
        </span>
        <p className="truncate text-[15px] font-semibold tracking-tight text-slate-900">
          {isInfertility ? "HSI Fertility Center" : "FNH Connect Healthcare"}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-clinic-line bg-clinic-soft px-2.5 py-1 text-[11px] font-semibold tracking-wide text-clinic-ink">
          {isInfertility ? "HSI Portal" : "General Portal"}
        </span>
        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
          {getRoleDisplayName(user.role)}
        </span>
      </div>
    </header>
  );
}
