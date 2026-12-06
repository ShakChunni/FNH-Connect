"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Pin, Settings } from "lucide-react";
import { getNavigationItems } from "./navigation";
import { SidebarProps } from "./types";
import Image from "next/image";
import { useAuth } from "@/app/AuthContext";
import ViewSwitcher from "./ViewSwitcher";
import { useEndShift } from "@/hooks/useEndShift";
import { canAccessApplicationPath, getDefaultRouteForRole } from "@/lib/roles";
import type { PortalType } from "@/types/auth";

interface UserProfileSectionProps {
  user: {
    email?: string;
    role: string;
    employeeId?: string;
    firstName?: string;
    lastName?: string;
    preferredName?: string;
    photoUrl?: string;
  };
  isExpanded: boolean;
  initials: string;
  displayName: string;
  portal: PortalType | null;
  availablePortals: PortalType[];
  onSwitchPortal: (portal: PortalType) => Promise<void>;
  isSwitchingPortal: boolean;
  onLogout: () => void;
}

function UserProfileSection({
  user,
  isExpanded,
  initials,
  displayName,
  portal,
  availablePortals,
  onSwitchPortal,
  isSwitchingPortal,
  onLogout,
}: UserProfileSectionProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  return (
    <div className="relative mt-auto" ref={profileRef}>
      {/* ViewSwitcher Dropdown */}
      <ViewSwitcher
        userRole={user.role}
        isExpanded={isExpanded}
        isOpen={isDropdownOpen}
        onToggle={setIsDropdownOpen}
        portal={portal}
        availablePortals={availablePortals}
        onSwitchPortal={onSwitchPortal}
        isSwitchingPortal={isSwitchingPortal}
        onLogout={onLogout}
        parentRef={profileRef}
      />

      <div
        className="clinic-rail-panel rounded-2xl px-2 py-2.5"
      >
        <button
          type="button"
          aria-label="Account menu"
          aria-expanded={isDropdownOpen}
          className={`flex w-full items-center rounded-2xl transition-opacity hover:opacity-80 cursor-pointer ${
            isExpanded ? "gap-3" : "justify-center"
          }`}
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
        >
          <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/15 text-sm font-semibold text-white">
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
          {isExpanded && (
            <>
              <div className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-semibold text-white">
                  {displayName}
                </p>
              </div>
              <span
                aria-hidden="true"
                className="ml-auto inline-flex h-8 w-8 shrink-0 items-center justify-center text-white/40"
              >
                <Settings className="h-4 w-4" />
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

import ConfirmModal from "@/components/ui/ConfirmModal";

// ... existing imports

export default function DesktopSidebar({
  isExpanded,
  isPinned,
  onExpandedChange,
  onPinnedChange,
}: SidebarProps) {
  /* import { useEndShift } from "@/hooks/useEndShift"; */ // Add this to top imports or ensure it's imported

  // ... inside component
  const {
    user,
    logout,
    portal,
    availablePortals,
    switchPortal,
    isSwitchingPortal,
  } = useAuth();
  const { endShift, isEnding: isEndingShift } = useEndShift();
  const expandTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const collapseTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const initials = useMemo(() => {
    if (!user) return "";
    const first = user.firstName?.charAt(0) ?? "";
    const last = user.lastName?.charAt(0) ?? "";
    return `${first}${last}`.toUpperCase();
  }, [user]);

  const displayName = useMemo(() => {
    if (!user) return "";
    return user.fullName || `${user.firstName} ${user.lastName}`;
  }, [user]);

  useEffect(() => {
    return () => {
      if (expandTimeoutRef.current) clearTimeout(expandTimeoutRef.current);
      if (collapseTimeoutRef.current) clearTimeout(collapseTimeoutRef.current);
    };
  }, []);

  const handleMouseEnter = useCallback(() => {
    if (expandTimeoutRef.current) clearTimeout(expandTimeoutRef.current);
    if (collapseTimeoutRef.current) clearTimeout(collapseTimeoutRef.current);
    onExpandedChange(true);
  }, [onExpandedChange]);

  const handleMouseLeave = useCallback(() => {
    if (!isPinned) {
      if (expandTimeoutRef.current) clearTimeout(expandTimeoutRef.current);
      collapseTimeoutRef.current = setTimeout(() => {
        if (!isPinned) {
          onExpandedChange(false);
        }
      }, 100);
    }
  }, [isPinned, onExpandedChange]);

  // Keyboard users: tabbing into the rail opens it, tabbing out closes it.
  const handleFocus = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      if (!e.target.matches(":focus-visible")) return;
      if (collapseTimeoutRef.current) clearTimeout(collapseTimeoutRef.current);
      onExpandedChange(true);
    },
    [onExpandedChange]
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      if (isPinned) return;
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      onExpandedChange(false);
    },
    [isPinned, onExpandedChange]
  );

  const handlePinToggle = useCallback(() => {
    onPinnedChange(!isPinned);
  }, [isPinned, onPinnedChange]);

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

  const pathname = usePathname();
  const asideRef = useRef<HTMLElement>(null);

  // After navigating by keyboard, close the floating rail so it doesn't cover the new page.
  useEffect(() => {
    if (!isPinned && !asideRef.current?.matches(":hover")) {
      onExpandedChange(false);
    }
  }, [pathname, isPinned, onExpandedChange]);

  const homeRoute = getDefaultRouteForRole(user?.role || "", portal || "general");

  return (
    <>
      <aside
        ref={asideRef}
        aria-label="Main navigation"
        className={`clinic-rail fixed inset-y-3 left-2 hidden flex-col overflow-hidden rounded-[1.65rem] transition-[width,box-shadow] duration-200 ease-standard motion-reduce:transition-none lg:flex ${
          isExpanded
            ? "w-(--sidebar-expanded-width)"
            : "w-(--sidebar-collapsed-width)"
        } ${isExpanded && !isPinned ? "shadow-xl shadow-slate-900/25" : ""}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        style={{
          zIndex: isPinned ? 70 : 60,
        }}
      >
        <div
          className={`flex min-h-0 flex-1 flex-col gap-3 py-3 text-white transition-[padding] duration-200 ease-standard motion-reduce:transition-none ${
            isExpanded ? "px-3" : "px-2"
          }`}
        >
          {/* First Container: Logo, Text, Pin Button, and Navigation */}
          <div
            className="clinic-rail-panel relative flex min-h-0 flex-col overflow-hidden rounded-2xl p-2.5"
          >
            <div
              className={`flex items-start gap-3 mb-3 relative z-10 ${
                isExpanded ? "justify-between" : "justify-center"
              }`}
            >
              {!isExpanded ? (
                <div className="relative h-10 w-10 shrink-0 flex items-center justify-center">
                  {portal === "infertility" ? (
                    <Image
                      src="/hsi-logo.png"
                      alt="HSI Center"
                      width={40}
                      height={40}
                      className="h-10 w-10 object-contain"
                      priority
                    />
                  ) : (
                    <Image
                      src="/fnh-logo.svg"
                      alt="FNH Healthcare"
                      width={40}
                      height={40}
                      className="object-contain brightness-0 invert"
                      priority
                    />
                  )}
                </div>
              ) : (
                <>
                  <Link
                    href={homeRoute}
                    className="flex items-center gap-3 flex-1 min-w-0"
                  >
                    {portal === "infertility" ? (
                      <Image
                        src="/hsi-logo.png"
                        alt="HSI Center"
                        width={40}
                        height={40}
                        className="h-10 w-10 shrink-0 object-contain"
                        priority
                      />
                    ) : (
                      <Image
                        src="/fnh-logo.svg"
                        alt="FNH Healthcare"
                        width={40}
                        height={40}
                        className="h-10 w-10 shrink-0 object-contain brightness-0 invert"
                        priority
                      />
                    )}
                    <div className="flex items-center gap-1 leading-tight min-w-0">
                      <span className="whitespace-nowrap text-sm font-semibold tracking-wide text-white">
                        {portal === "infertility" ? "HSI Center" : "FNH Connect"}
                      </span>
                    </div>
                  </Link>
                  <button
                    onClick={handlePinToggle}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/50 transition-colors duration-150 hover:text-white hover:bg-white/10 hover:cursor-pointer shrink-0"
                    title={isPinned ? "Unpin sidebar" : "Pin sidebar"}
                    aria-label={isPinned ? "Unpin sidebar" : "Pin sidebar"}
                  >
                    <Pin
                      className={`h-4 w-4 transition-transform duration-200 ${
                        isPinned ? "rotate-45 text-white" : ""
                      }`}
                    />
                  </button>
                </>
              )}
            </div>

            {isExpanded && <p className="px-2 pt-1 pb-2 text-[11px] font-semibold tracking-wider text-slate-300 uppercase">Workspace</p>}
            <nav className="sidebar-scrollbar min-h-0 overflow-y-auto pr-0.5">
              <ul className="space-y-1.5">
                {getNavigationItems(user?.role, portal).map((item) => {
                  const isActive = pathname === item.href.split("?")[0];
                  const Icon = item.icon;

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-label={item.label}
                        aria-current={isActive ? "page" : undefined}
                        title={isExpanded ? undefined : item.label}
                        className={`clinic-rail-link group relative flex min-h-11 items-center rounded-xl px-2 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white ${isExpanded ? "gap-2.5" : "justify-center"}`}
                      >
                        <span
                          className="clinic-rail-icon grid size-8 shrink-0 place-items-center rounded-lg transition-colors"
                        >
                          <Icon aria-hidden className="size-[18px]" />
                        </span>
                        {isExpanded && (
                          <span className="min-w-0 truncate text-sm font-medium">
                            {item.label}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          {/* Third Container: User Info - separate at bottom */}
          {user && (
            <UserProfileSection
              user={user}
              isExpanded={isExpanded}
              initials={initials}
              displayName={displayName}
              portal={portal}
              availablePortals={availablePortals}
              onSwitchPortal={switchPortal}
              isSwitchingPortal={isSwitchingPortal}
              onLogout={handleLogoutClick}
            />
          )}
        </div>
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
