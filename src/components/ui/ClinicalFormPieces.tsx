"use client";

import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FormSection<Id extends string> {
  id: Id;
  label: string;
  icon: ElementType;
}

export function ClinicalSectionNav<Id extends string>({
  sections,
  current,
  onSelect,
  action,
}: {
  sections: readonly FormSection<Id>[];
  current: string;
  onSelect: (id: Id) => void;
  action?: ReactNode;
}) {
  return (
    <nav aria-label="Form sections" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      {sections.map(({ id, label, icon: Icon }) => {
        const isCurrent = current === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={isCurrent ? "location" : undefined}
            onClick={() => onSelect(id)}
            className={cn(
              "flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-all duration-150 sm:px-3 sm:text-sm",
              isCurrent
                ? "border-clinic-line bg-clinic-tint text-clinic-ink shadow-2xs"
                : "border-slate-200/90 bg-white text-slate-600 hover:border-clinic-line hover:bg-clinic-soft hover:text-clinic-ink",
            )}
          >
            <Icon aria-hidden className="size-3.5 shrink-0 sm:size-4" />
            {label}
          </button>
        );
      })}
      {action}
    </nav>
  );
}

export function ClinicalSectionHeading({ icon: Icon, title, description }: {
  icon: ElementType;
  title: string;
  description?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start gap-3 border-b border-clinic-line pb-3 sm:mb-5 sm:items-center">
      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-clinic-soft text-clinic-ink ring-1 ring-inset ring-clinic-line sm:size-10">
        <Icon aria-hidden className="size-4 sm:size-5" />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-900 sm:text-base">{title}</h3>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-sm">{description}</p>}
      </div>
    </div>
  );
}
