"use client";

import React, { useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { ClientPortal } from "@/components/ui/ClientPortal";
import {
  backdropVariants,
  preserveLockBodyScroll,
  preserveUnlockBodyScroll,
} from "@/components/ui/modal-animations";
import { DRAWER_TRANSITION } from "@/lib/motion";

export interface FilterDrawerShellProps {
  isOpen: boolean;
  onClose: () => void;
  onClearAll: () => void;
  activeCount: number;
  title?: string;
  subtitle?: string;
  titleId?: string;
  applyLabel?: string;
  children: React.ReactNode;
}

const drawerVariants = {
  hidden: { x: "100%" },
  visible: { x: 0, transition: DRAWER_TRANSITION },
  exit: { x: "100%", transition: DRAWER_TRANSITION },
};

/**
 * Shared slide-over filter drawer styled with the clinic design system:
 * light gradient header, calm canvas body with carded filter controls,
 * and sticky safe-area footer with clinic primary actions.
 */
export const FilterDrawerShell: React.FC<FilterDrawerShellProps> = ({
  isOpen,
  onClose,
  onClearAll,
  activeCount,
  title = "Filters",
  subtitle = "Refine visible records",
  titleId = "filter-panel-title",
  applyLabel = "Apply Filters",
  children,
}) => {
  const isLockedRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && !isLockedRef.current) {
      preserveLockBodyScroll();
      isLockedRef.current = true;
    } else if (!isOpen && isLockedRef.current) {
      preserveUnlockBodyScroll();
      isLockedRef.current = false;
    }
    return () => {
      if (isLockedRef.current) {
        preserveUnlockBodyScroll();
        isLockedRef.current = false;
      }
    };
  }, [isOpen]);

  const handleBackdropClick = useCallback(
    (event: React.MouseEvent) => {
      if (event.target === event.currentTarget) {
        onClose();
      }
    },
    [onClose],
  );

  return (
    <ClientPortal>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="filter-drawer-root"
            className="fixed inset-0 z-[100000]"
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            {/* Backdrop */}
            <motion.div
              variants={backdropVariants}
              onClick={handleBackdropClick}
              className="fixed inset-0 bg-slate-950/45"
              aria-hidden="true"
            />

            {/* Slide-out Drawer */}
            <motion.aside
              variants={drawerVariants}
              className="clinic-drawer fixed inset-y-0 right-0 z-[100001] flex h-dvh max-h-dvh w-full max-w-full flex-col overflow-hidden sm:w-[min(410px,calc(100vw-1rem))] sm:rounded-l-[1.75rem]"
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
            >
              {/* Header */}
              <header className="clinic-modal-header flex shrink-0 items-center justify-between gap-3 border-b border-clinic-line px-4 py-4 sm:px-5 sm:py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-clinic-tint text-clinic-ink ring-1 ring-inset ring-clinic-line">
                    <SlidersHorizontal aria-hidden className="size-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2
                        id={titleId}
                        className="truncate text-base font-semibold tracking-tight text-slate-950 sm:text-lg"
                      >
                        {title}
                      </h2>
                      {activeCount > 0 && (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-clinic px-1.5 text-[11px] font-bold text-white tabular-nums">
                          {activeCount}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {activeCount > 0
                        ? `${activeCount} active filter${activeCount === 1 ? "" : "s"}`
                        : subtitle}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-clinic-line hover:bg-clinic-soft hover:text-clinic-ink"
                  aria-label="Close filters"
                >
                  <X aria-hidden className="size-[18px]" />
                </button>
              </header>

              {/* Scrollable Filter Body */}
              <div className="clinic-dialog-body custom-scrollbar min-h-0 flex-1 space-y-3.5 overscroll-contain overflow-y-auto p-4 sm:p-5">
                {children}
              </div>

              {/* Footer */}
              <footer className="clinic-modal-footer shrink-0 px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-4">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClearAll}
                    disabled={activeCount === 0}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-clinic-line hover:bg-clinic-soft hover:text-clinic-ink disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <RotateCcw aria-hidden className="size-4" />
                    Reset
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="flex min-h-11 flex-[1.25] items-center justify-center gap-2 rounded-xl bg-clinic px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-clinic-hover"
                  >
                    <span>{applyLabel}</span>
                    {activeCount > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1.5 text-[11px] font-bold text-white tabular-nums">
                        {activeCount}
                      </span>
                    )}
                  </button>
                </div>
              </footer>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </ClientPortal>
  );
};

export default FilterDrawerShell;
