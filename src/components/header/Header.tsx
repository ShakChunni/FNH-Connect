"use client";

import { useAuth } from "@/app/AuthContext";

export default function Header() {
  const { user, portal } = useAuth();

  if (!user) return null;

  const isInfertility = portal === "infertility";

  return (
    <header className="hidden border-b border-slate-200/70 bg-white px-8 py-3.5 text-slate-900 lg:flex">
      <div className="flex items-center gap-2.5">
        <span aria-hidden className="size-2 rounded-full bg-clinic" />
        <p className="text-[15px] font-semibold tracking-tight">
          {isInfertility ? "HSI Infertility Portal" : "FNH Connect Healthcare Portal"}
        </p>
      </div>
    </header>
  );
}
