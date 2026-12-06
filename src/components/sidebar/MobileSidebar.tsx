"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronUp, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import { getNavigationItems } from "./navigation";
import { useAuth } from "@/app/AuthContext";
import ViewSwitcher from "./ViewSwitcher";
import { useEndShift } from "@/hooks/useEndShift";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { canAccessApplicationPath, getDefaultRouteForRole, getRoleDisplayName } from "@/lib/roles";
import { backdropVariants } from "@/components/ui/modal-animations";
import { DRAWER_TRANSITION } from "@/lib/motion";

export default function MobileSidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const pathname = usePathname();
  const overlayRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const {
    user,
    logout,
    portal,
    availablePortals,
    switchPortal,
    isSwitchingPortal,
  } = useAuth();
  const { endShift, isEnding: isEndingShift } = useEndShift();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const homeRoute = getDefaultRouteForRole(user?.role || "", portal || "general");

  // ... (useMemo for initials, displayName)
  const initials = useMemo(() => {
    if (!user) return "";
    const first = user.firstName?.charAt(0) ?? "";
    const last = user.lastName?.charAt(0) ?? "";
    const value = `${first}${last}`.toUpperCase();
    return value || "JD";
  }, [user]);

  const displayName = useMemo(() => {
    if (!user) return "";
    return user.fullName || `${user.firstName} ${user.lastName}`;
  }, [user]);

  // ... (handlers)
  const handleToggle = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    drawerCloseRef.current?.focus({ preventScroll: true });
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      handleClose();
      toggleRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [isOpen, handleClose]);

  const handleOverlayClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (event.target === overlayRef.current) {
        handleClose();
      }
    },
    [handleClose],
  );

  // ... (useEffect for body scroll)
  useEffect(() => {
    if (isOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollY}px`;
      document.body.style.left = "0";
      document.body.style.width = "100%";
      document.body.style.overflow = "hidden";
    } else {
      const scrollY = document.body.style.top;
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.width = "";
      document.body.style.overflow = "";
      if (scrollY) {
        window.scrollTo(0, parseInt(scrollY || "0", 10) * -1);
      }
    }
    return () => {
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.width = "";
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    handleClose();
  }, [pathname, handleClose]);

  const handleLogoutClick = () => {
    // Check if user has a role that typically has shifts (handles cash)
    const role = user?.role?.toLowerCase();
    const staffRole = user?.staffRole?.toLowerCase() || "";

    // Roles that need to confirm shift end: system-admin, operator, receptionist, staff
    const needsShiftConfirmation =
      role === "system-admin" ||
      role === "operator" ||
      role === "receptionist" ||
      role === "staff" ||
      staffRole === "system-admin" ||
      staffRole === "operator" ||
      staffRole === "receptionist";

    if (needsShiftConfirmation) {
      setShowLogoutConfirm(true);
    } else {
      logout();
    }
  };

  const confirmLogout = async () => {
    await endShift(() => {
      logout();
      setShowLogoutConfirm(false);
    });
  };

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2.5 border-b border-clinic-line bg-white/95 px-3 text-slate-900 backdrop-blur-xs lg:hidden"
      >
        <button
          ref={toggleRef}
          type="button"
          onClick={handleToggle}
          className="grid size-10 place-items-center rounded-xl border border-clinic-line/70 bg-clinic-soft text-clinic-ink transition-colors hover:bg-clinic-tint"
          aria-label="Toggle navigation"
          aria-expanded={isOpen}
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link href={homeRoute} className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base font-semibold tracking-tight text-slate-950">
            {portal === "infertility" ? "HSI Center" : "FNH Connect"}
          </span>
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-clinic-line bg-clinic-soft px-2.5 py-1 text-[11px] font-semibold text-clinic-ink">
          <span aria-hidden className="size-1.5 rounded-full bg-clinic" />
          {portal === "infertility" ? "HSI portal" : "General"}
        </span>
      </header>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="mobile-nav-backdrop"
            ref={overlayRef}
            variants={backdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="lg:hidden fixed inset-0 z-40 bg-slate-950/45"
            onClick={handleOverlayClick}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.aside
            key="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={DRAWER_TRANSITION}
            className="clinic-rail fixed top-0 left-0 z-50 h-dvh w-full max-w-[19.5rem] rounded-r-[1.5rem] text-white shadow-2xl lg:hidden"
          >
            <nav className="flex h-full flex-col gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
              {/* First Container: Logo, Text, and Navigation */}
              <div className="clinic-rail-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl p-3">
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 px-0.5 pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/8 p-1.5 ring-1 ring-inset ring-white/10">
                      {portal === "infertility" ? (
                        <Image
                          src="/hsi-logo.png"
                          alt="HSI Center"
                          width={28}
                          height={28}
                          className="size-7 shrink-0 object-contain"
                        />
                      ) : (
                        <Image
                          src="/fnh-logo.svg"
                          alt="FNH Healthcare"
                          width={28}
                          height={28}
                          className="size-7 shrink-0 object-contain brightness-0 invert"
                        />
                      )}
                    </div>
                    <div className="min-w-0 leading-tight">
                      <div className="truncate text-sm font-semibold text-white">
                        {portal === "infertility" ? "HSI Center" : "FNH Connect"}
                      </div>
                      <div className="truncate text-[11px] font-medium text-white/55">
                        {portal === "infertility" ? "Fertility portal" : "Hospital portal"}
                      </div>
                    </div>
                  </div>
                  <button
                    ref={drawerCloseRef}
                    type="button"
                    onClick={() => { handleClose(); toggleRef.current?.focus({ preventScroll: true }); }}
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/8 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
                    aria-label="Close navigation"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </div>

                <p className="px-2 pb-2 text-[10px] font-semibold tracking-[0.18em] text-white/45 uppercase">
                  Workspace
                </p>

                {/* Navigation inside first container - Scrollable */}
                <div className="min-h-0 flex-1 overflow-y-auto sidebar-scrollbar pr-0.5">
                  <ul className="space-y-1.5">
                    {getNavigationItems(user?.role, portal).map((item) => {
                      const isActive = pathname === item.href.split("?")[0];
                      const Icon = item.icon;

                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={handleClose}
                            aria-current={isActive ? "page" : undefined}
                            className="clinic-rail-link flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm font-medium transition-colors"
                          >
                            <span className="clinic-rail-icon grid size-8 shrink-0 place-items-center rounded-lg">
                              <Icon aria-hidden className="size-[18px]" />
                            </span>
                            <span className="truncate">{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              {/* Bottom Container: User Info */}
              {user && (
                <div className="relative mt-auto shrink-0" ref={profileRef}>
                  <ViewSwitcher
                    userRole={user.role}
                    isExpanded={true}
                    isOpen={isDropdownOpen}
                    onToggle={setIsDropdownOpen}
                    portal={portal}
                    availablePortals={availablePortals}
                    onSwitchPortal={switchPortal}
                    isSwitchingPortal={isSwitchingPortal}
                    onLogout={handleLogoutClick}
                    parentRef={profileRef}
                  />

                  <div className="clinic-rail-panel rounded-2xl p-1.5">
                    <button
                      type="button"
                      aria-label="Account menu"
                      aria-expanded={isDropdownOpen}
                      className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors hover:bg-white/8"
                      onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/14 text-xs font-semibold text-white ring-1 ring-inset ring-white/15">
                        {user.photoUrl ? (
                          <img
                            src={user.photoUrl}
                            alt={`${user.firstName} ${user.lastName}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initials
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold leading-tight text-white">
                          {displayName}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] font-medium text-white/55">
                          {getRoleDisplayName(user.role)}
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className="ml-auto inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-white/55"
                      >
                        <ChevronUp
                          className={`size-4 transition-transform duration-200 ${
                            isDropdownOpen ? "rotate-180 text-white" : ""
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </nav>
          </motion.aside>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={confirmLogout}
        isLoading={isEndingShift}
        title="End Shift & Logout"
        variant="warning"
        confirmLabel="Yes, End Shift & Logout"
        cancelLabel="Cancel"
      >
        <div className="space-y-3">
          <p className="font-semibold text-fnh-navy-dark">
            Have you handed over all collected cash to the manager?
          </p>
          <p className="text-sm text-slate-600">
            You cannot logout until the cash handover is complete. Please ensure
            all finances are settled before leaving.
          </p>
          {user && canAccessApplicationPath(user.role, portal ?? "general", "/cash-handover") && (
            <Link href={`/cash-handover?portal=${portal ?? "general"}`} onClick={() => setShowLogoutConfirm(false)} className="inline-block text-sm font-semibold text-clinic-ink underline underline-offset-4">Review cash handover</Link>
          )}
          <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-sm text-amber-800 font-medium">
              ⚠️ This will log you out from ALL devices
            </p>
            <p className="text-xs text-amber-700 mt-1">
              Ending your shift will invalidate all your active sessions across
              phones, tablets, and other computers.
            </p>
          </div>
        </div>
      </ConfirmModal>
    </>
  );
}
