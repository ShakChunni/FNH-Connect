"use client";

import React from "react";
import { Layers3 } from "lucide-react";

export interface PageHeaderProps {
  /** Main title of the page */
  title: string;
  /** Subtitle/description below the title */
  subtitle?: string;
  /** Action buttons or content to display on the right */
  actions?: React.ReactNode;
  /** Additional CSS classes for the container */
  className?: string;
  eyebrow?: string;
  icon?: React.ElementType;
}

/**
 * PageHeader Component
 * Displays a page title with optional subtitle on the left and action buttons on the right.
 * Responsive design with proper spacing and typography.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  actions,
  className = "",
  eyebrow,
  icon: Icon = Layers3,
}) => {
  return (
    <header className={`clinic-page-heading flex min-w-0 flex-col gap-3.5 rounded-[1.55rem] border border-clinic-line p-4 shadow-xs sm:p-5 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-4 lg:px-6 ${className}`}>
      {/* Left: Title and Subtitle */}
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-clinic-ink uppercase">
            <Icon aria-hidden size={14} />{eyebrow}
          </p>
        )}
        <h1 className="text-2xl leading-tight font-semibold tracking-tight text-slate-950 sm:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 max-w-[58ch] text-sm text-slate-600">
            {subtitle}
          </p>
        )}
      </div>

      {/* Right: Actions */}
      {actions && (
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          {actions}
        </div>
      )}
    </header>
  );
};

export default PageHeader;
