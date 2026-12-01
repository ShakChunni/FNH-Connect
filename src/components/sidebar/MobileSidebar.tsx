"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Settings } from "lucide-react";
import Image from "next/image";
import { getNavigationItems } from "./navigation";
import { useAuth } from "@/app/AuthContext";
import ViewSwitcher from "./ViewSwitcher";
import { useEndShift } from "@/hooks/useEndShift";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { canAccessApplicationPath, getDefaultRouteForRole } from "@/lib/roles";

const SIDEBAR_BG = "var(--fnh-black)"; // FNH Black
const CONTAINER_BG = "var(--sidebar)"; // Dark navy

export default function MobileSidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const pathname = usePathname();
  const overlayRef = useRef<HTMLDivElement>(null);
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
      {/* ... header ... (omitted for brevity in replacement, but kept logic same) */}
      <header
        className="lg:hidden fixed top-0 left-0 right-0 z-40 flex h-16 items-center gap-3 px-2 text-fnh-navy bg-white border-b border-slate-200"
      >
        <button
          onClick={handleToggle}
          className="inline-flex h-12 w-12 items-center justify-center rounded-xl transition-colors text-slate-900 hover:bg-slate-100 active:bg-slate-200"
          aria-label="Toggle navigation"
          aria-expanded={isOpen}
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link href={homeRoute} className="flex flex-1 flex-col">
          <span className="text-base font-semibold text-slate-900">
            {portal === "infertility" ? "HSI Center" : "FNH Connect"}
          </span>
        </Link>
      </header>

      {isOpen && (
        <div
          ref={overlayRef}
          className="lg:hidden fixed inset-0 z-30 bg-slate-950/50 animate-in fade-in duration-200"
          onClick={handleOverlayClick}
        />
      )}

      <aside
        className={`lg:hidden fixed left-0 top-0 z-40 h-dvh w-full max-w-[20rem] transform bg-sidebar text-sidebar-foreground transition-transform duration-250 ease-standard ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ background: SIDEBAR_BG }}
      >
        <nav className="flex h-full flex-col gap-3 px-3 pb-4 pt-4 overflow-y-auto">
          {/* First Container: Logo, Text, and Navigation */}
          <div
            className="rounded-2xl p-3 shrink-0"
            style={{ background: CONTAINER_BG }}
          >
            <div className="flex items-center justify-between gap-2 mb-2 px-1">
              <div className="flex items-center gap-2">
                {portal === "infertility" ? (
                  <Image
                    src="/hsi-logo.png"
                    alt="HSI Center"
                    width={32}
                    height={32}
                    className="h-8 w-8 shrink-0 object-contain"
                  />
                ) : (
                  <Image
                    src="/fnh-logo.svg"
                    alt="FNH Healthcare"
                    width={32}
                    height={32}
                    className="h-8 w-8 shrink-0 object-contain brightness-0 invert"
                  />
                )}
                <div className="text-2xs font-bold uppercase tracking-[0.25em] text-white/80 leading-tight">
                  {portal === "infertility" ? "HSI Center" : "FNH Connect"}
                </div>
              </div>
              <button
                onClick={handleClose}
                className="inline-flex h-8 w-8 items-center justify-center text-white/70 transition-colors hover:text-white shrink-0"
                aria-label="Close navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
            </div>
            {/* Navigation inside first container - Scrollable */}
            <div
              className="overflow-y-auto sidebar-scrollbar pr-1"
              style={{
                maxHeight: "calc(100vh - 260px)", // Accounts for logo, user section, and padding on mobile
                minHeight: "200px",
              }}
            >
              <ul className="space-y-2">
                {getNavigationItems(user?.role, portal).map((item) => {
                  const isActive = pathname === item.href.split("?")[0];
                  const Icon = item.icon;

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={handleClose}
                        className={`group flex items-center rounded-xl px-2 py-2 text-xs font-medium transition-colors duration-200 ease-[cubic-bezier(0.25,0.1,0.25,1)] ${
                          isActive
                            ? "bg-white/15 text-white border-r-4 border-yellow-400"
                            : "text-white/85 hover:bg-white/10 hover:text-white"
                        } gap-2`}
                      >
                        <span
                          className={`flex h-7 w-7 min-w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
                            isActive
                              ? "bg-white/15 text-white"
                              : "text-white/70 group-hover:text-white"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="whitespace-nowrap">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Third Container: User Info - separate at bottom */}
          {user && (
            <div className="relative mt-auto shrink-0" ref={profileRef}>
              {/* ViewSwitcher Dropdown */}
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

              <div
                className="rounded-2xl px-3 py-2"
                style={{ background: CONTAINER_BG }}
              >
                <div
                  className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                >
                  <div className="flex h-9 w-9 min-w-9 items-center justify-center rounded-full bg-white/15 text-sm font-semibold text-white shrink-0 overflow-hidden">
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
                    <p className="truncate text-xs font-semibold text-white">
                      {displayName}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center text-white/40 transition-colors duration-200 hover:text-white"
                    aria-label="View switcher"
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </nav>
      </aside>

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
            <Link href={`/cash-handover?portal=${portal ?? "general"}`} onClick={() => setShowLogoutConfirm(false)} className="inline-block text-sm font-semibold text-teal-800 underline underline-offset-4">Review cash handover</Link>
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
