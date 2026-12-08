"use client";

import React from "react";
import { X } from "lucide-react";

interface ModalHeaderProps {
  /** Icon component to display */
  icon: React.ElementType;
  /** Icon tint. 'indigo' and 'purple' render as the portal accent. */
  iconColor?: "blue" | "indigo" | "purple" | "green" | "red" | "teal" | "portal";
  /** Main title text */
  title: string;
  /** Optional subtitle/description */
  subtitle?: string;
  /** Close button handler */
  onClose: () => void;
  /** Disable close button (e.g., during submission) */
  isDisabled?: boolean;
  /** Optional navigation tabs */
  children?: React.ReactNode;
  /** Optional extra content next to close button */
  extra?: React.ReactNode;
}

const iconTints = {
  blue: "bg-blue-50 text-blue-600 ring-blue-100",
  // indigo/purple are kept as names for older callers; both follow the portal accent now
  indigo: "bg-clinic-soft text-clinic-ink ring-clinic-line",
  purple: "bg-clinic-soft text-clinic-ink ring-clinic-line",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  red: "bg-red-50 text-red-600 ring-red-100",
  teal: "bg-teal-50 text-teal-700 ring-teal-100",
  portal: "bg-clinic-tint text-clinic-ink ring-clinic-line",
};

export function ModalHeader({
  icon: Icon,
  iconColor = "blue",
  title,
  subtitle,
  onClose,
  isDisabled = false,
  children,
  extra,
}: ModalHeaderProps) {
  return (
    <div className="clinic-modal-header sticky top-0 z-10 shrink-0 rounded-t-[inherit] border-b border-clinic-line bg-white">
      <div className="flex justify-between items-center gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`flex size-8 items-center justify-center rounded-xl ring-1 ring-inset shrink-0 sm:size-10 ${iconTints[iconColor]}`}
          >
            <Icon aria-hidden className="size-4 sm:size-5" />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="break-words text-base font-semibold leading-tight tracking-tight text-slate-900 sm:text-lg md:text-xl">
              {title}
            </h2>
            {subtitle && (
              <p className="text-slate-500 text-sm leading-tight mt-0.5 hidden sm:block truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {extra && <div className="hidden sm:block">{extra}</div>}
          <button
            type="button"
            onClick={onClose}
            disabled={isDisabled}
            className="flex size-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-clinic-line hover:bg-clinic-soft hover:text-clinic-ink disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {children && (
        <div className="px-4 sm:px-6 pb-3 sm:pb-4">{children}</div>
      )}
    </div>
  );
}

export default ModalHeader;
