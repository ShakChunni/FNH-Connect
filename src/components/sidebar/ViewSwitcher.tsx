"use client";

import { useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Baby, Building2, Check, LogOut, UserCircle } from "lucide-react";
import type { PortalType } from "@/types/auth";
import { sharedPortalHref } from "@/lib/portalContext";
import { DURATION, tween } from "@/lib/motion";

type ViewMode = "general" | "infertility" | "logout";

interface ViewSwitcherProps {
  userRole: string;
  isExpanded: boolean;
  onToggle: (isOpen: boolean) => void;
  isOpen: boolean;
  portal: PortalType | null;
  availablePortals: PortalType[];
  isSwitchingPortal?: boolean;
  onSwitchPortal?: (portal: PortalType) => void | Promise<void>;
  onLogout?: () => void;
  parentRef?: React.RefObject<HTMLDivElement | null>;
}

const popoverVariants = {
  hidden: { opacity: 0, y: 8, scale: 0.98 },
  visible: { opacity: 1, y: 0, scale: 1, transition: tween(DURATION.fast) },
  exit: { opacity: 0, y: 6, scale: 0.985, transition: tween(0.12) },
};

export default function ViewSwitcher({
  userRole: _userRole,
  isExpanded,
  onToggle,
  isOpen,
  portal,
  availablePortals,
  isSwitchingPortal = false,
  onSwitchPortal,
  onLogout,
  parentRef,
}: ViewSwitcherProps) {
  const dropdownRef = useRef<HTMLDivElement>(null);

  const portalViews = availablePortals.map((availablePortal) => ({
    id: availablePortal,
    label:
      availablePortal === "infertility" ? "HSI Center" : "Hospital Portal",
    subtitle:
      availablePortal === "infertility"
        ? "Infertility patients and cash"
        : "Admissions, pathology, and operations",
    icon: availablePortal === "infertility" ? Baby : Building2,
  }));

  const handleClose = useCallback(() => {
    onToggle(false);
  }, [onToggle]);

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      const refToCheck = parentRef?.current || dropdownRef.current;
      if (refToCheck && !refToCheck.contains(event.target as Node)) {
        handleClose();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        handleClose();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, parentRef, handleClose]);

  const handleViewSwitch = (viewId: ViewMode | "logout") => {
    if (viewId === "general" || viewId === "infertility") {
      handleClose();

      if (viewId !== portal) {
        queueMicrotask(() => {
          Promise.resolve(onSwitchPortal?.(viewId)).catch((error) => {
            console.error("[ViewSwitcher] Portal switch failed:", error);
          });
        });
      }
      return;
    }

    if (viewId === "logout") {
      onLogout?.();
      handleClose();
    }
  };

  return (
    <div ref={dropdownRef}>
      <AnimatePresence>
        {isExpanded && isOpen && (
          <motion.div
            key="view-switcher-popover"
            variants={popoverVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{
              background: "var(--clinic-rail-panel)",
              transformOrigin: "bottom center",
            }}
            className="absolute bottom-full left-0 right-0 z-30 mb-2 overflow-hidden rounded-2xl border border-white/12 shadow-[0_18px_42px_rgba(6,12,24,0.45)] ring-1 ring-black/20"
          >
            <div className="p-2.5">
              {portalViews.length > 1 && (
                <div className="mb-2 border-b border-white/10 pb-2">
                  <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">
                    Switch Portal
                  </p>
                  <div className="space-y-1">
                    {portalViews.map((view) => {
                      const isActive = portal === view.id;
                      const Icon = view.icon;

                      return (
                        <button
                          key={view.id}
                          type="button"
                          onClick={() => handleViewSwitch(view.id)}
                          disabled={isSwitchingPortal || isActive}
                          className={`flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 ${
                            isActive
                              ? "bg-white/12 text-white cursor-default"
                              : "text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
                          } ${isSwitchingPortal ? "cursor-wait opacity-70" : ""}`}
                        >
                          <div
                            className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                              view.id === "infertility"
                                ? "bg-[#8fb3ea]/18 text-[#c9d9f3]"
                                : "bg-teal-400/18 text-teal-200"
                            }`}
                          >
                            <Icon aria-hidden className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold sm:text-sm">
                              {view.label}
                            </p>
                            <p className="truncate text-[11px] text-white/55">
                              {view.subtitle}
                            </p>
                          </div>
                          {isActive && (
                            <Check
                              aria-hidden
                              className="size-4 shrink-0 text-[var(--clinic-rail-accent)]"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <Link
                href={sharedPortalHref("/profile", portal)}
                onClick={handleClose}
                className="mb-1 flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-white/80 transition-colors duration-150 hover:bg-white/10 hover:text-white"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white/85">
                  <UserCircle aria-hidden className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold sm:text-sm">
                    Profile
                  </p>
                  <p className="truncate text-[11px] text-white/55">
                    Account details &amp; password
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => handleViewSwitch("logout")}
                className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-rose-300 transition-colors duration-150 hover:bg-rose-500/15 hover:text-rose-200"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/18 text-rose-300">
                  <LogOut aria-hidden className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold sm:text-sm">
                    Logout
                  </p>
                  <p className="truncate text-[11px] text-rose-200/70">
                    Sign out of your account
                  </p>
                </div>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
