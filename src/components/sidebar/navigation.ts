import {
  Home,
  Baby,
  Microscope,
  Users,
  FileText,
  ClipboardList,
  Building2,
  Wallet,
  Pill,
  Stethoscope,
} from "lucide-react";
import { NavigationItem } from "./types";
import {
  isAdminRole,
  isSystemAdminRole,
  isReceptionistRole,
  isPharmacistRole,
  isReceptionistInfertilityRole,
} from "@/lib/roles";
import type { PortalType } from "@/types/auth";

/** Only the system admin manages login accounts; other admins see staff records. */
const staffPageLabel = (role: string) =>
  isSystemAdminRole(role) ? "User Management" : "Staff Management";

// Receptionist allowed routes for sidebar filtering
const RECEPTIONIST_SIDEBAR_ROUTES = [
  "/dashboard",
  "/general-admission",
  "/pathology",
  "/doctor-chamber",
  "/patient-records",
];

// Pharmacist allowed routes for sidebar filtering
const PHARMACIST_SIDEBAR_ROUTES = ["/medicine-inventory"];

// Infertility portal sidebar routes
const INFERTILITY_SIDEBAR_ROUTES = ["/infertility"];

// Full navigation items - will be filtered based on user role
export const navigationItems: NavigationItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: Home,
  },
  {
    label: "General Admission",
    href: "/general-admission",
    icon: Building2,
  },
  {
    label: "HSI Center",
    href: "/infertility",
    icon: Baby,
  },
  {
    label: "Pathology",
    href: "/pathology",
    icon: Microscope,
  },
  {
    label: "Dr Sufia Khatun Chamber",
    href: "/doctor-chamber",
    icon: Stethoscope,
  },
  {
    label: "Medicine Inventory",
    href: "/medicine-inventory",
    icon: Pill,
  },
  {
    label: "Patient Records",
    href: "/patient-records",
    icon: ClipboardList,
    adminOnly: true,
  },
  {
    label: "Cash Tracking",
    href: "/admin/cash-tracking",
    icon: Wallet,
    adminOnly: true,
  },
  {
    label: "HSI Center Cash",
    href: "/admin/infertility-cash-tracking",
    icon: Wallet,
    adminOnly: true,
  },
  {
    label: "User Management",
    href: "/admin/user-management",
    icon: Users,
    adminOnly: true,
  },
  {
    label: "Activity Logs",
    href: "/admin/activity-logs",
    icon: FileText,
    adminOnly: true,
    systemAdminOnly: true,
  },
];

// Infertility-specific navigation items
export const infertilityNavigationItems: NavigationItem[] = [
  {
    label: "HSI Center Patients",
    href: "/infertility",
    icon: Baby,
  },
];

/**
 * Get navigation items filtered by user role and portal
 * Uses the existing roles.ts utility functions
 */
export function getNavigationItems(
  userRole?: string,
  portal?: PortalType | null
): NavigationItem[] {
  // Infertility portal: always show only infertility routes
  if (portal === "infertility") {
    // Admin/system-admin in infertility: see infertility items + shared admin items
    if (userRole && isAdminRole(userRole)) {
      const items: NavigationItem[] = [
        {
          label: "HSI Center Patients",
          href: "/infertility",
          icon: Baby,
        },
        {
          label: "Patient Records",
          href: "/infertility/patient-records",
          icon: ClipboardList,
        },
        {
          label: "HSI Center Cash",
          href: "/admin/infertility-cash-tracking",
          icon: Wallet,
        },
      ];

      if (isSystemAdminRole(userRole)) {
        items.push({
          label: "Activity Logs",
          href: "/admin/activity-logs?portal=infertility",
          icon: FileText,
        });
      }
      items.push({
        label: staffPageLabel(userRole),
        href: "/admin/user-management?portal=infertility",
        icon: Users,
      });

      return items;
    }
    // Infertility receptionist: infertility patients + patient records.
    // Regular receptionists in the infertility portal are excluded because
    // Patient Records data is scoped to infertility patients (which their role
    // cannot access), so the page would render empty for them.
    if (userRole && isReceptionistInfertilityRole(userRole)) {
      return [
        ...infertilityNavigationItems,
        {
          label: "Patient Records",
          href: "/infertility/patient-records",
          icon: ClipboardList,
        },
      ];
    }

    // Other receptionists in infertility: only infertility nav items
    return infertilityNavigationItems;
  }

  // ── GENERAL PORTAL ──
  // All general portal views exclude infertility-specific items

  if (!userRole) {
    return navigationItems.filter(
      (item) =>
        !item.adminOnly &&
        item.href !== "/infertility" &&
        item.href !== "/admin/infertility-cash-tracking"
    );
  }

  // Infertility-only receptionist should never reach general portal
  // (enforced by middleware); defensive fallback
  if (isReceptionistInfertilityRole(userRole)) {
    return navigationItems.filter(
      (item) =>
        !item.adminOnly && INFERTILITY_SIDEBAR_ROUTES.includes(item.href)
    );
  }

  // Regular receptionist in general portal
  if (isReceptionistRole(userRole)) {
    return navigationItems.filter(
      (item) =>
        (item.href === "/patient-records" || !item.adminOnly) &&
        RECEPTIONIST_SIDEBAR_ROUTES.includes(item.href)
    );
  }

  // Admin in general portal: all items except infertility-specific ones
  // Activity Logs are for the system admin. Other admins only manage staff records.
  if (isAdminRole(userRole)) {
    return navigationItems.filter(
      (item) =>
        item.href !== "/infertility" &&
        item.href !== "/admin/infertility-cash-tracking" &&
        !(item.systemAdminOnly && !isSystemAdminRole(userRole))
    ).map((item) => {
      if (item.href === "/admin/user-management") {
        return { ...item, label: staffPageLabel(userRole), href: `${item.href}?portal=general` };
      }
      return item.href === "/admin/activity-logs"
        ? { ...item, href: `${item.href}?portal=general` }
        : item;
    });
  }

  // Pharmacist: strictly medicine inventory
  if (isPharmacistRole(userRole)) {
    return navigationItems.filter(
      (item) =>
        !item.adminOnly && PHARMACIST_SIDEBAR_ROUTES.includes(item.href)
    );
  }

  // Fallback: non-admin, non-receptionist, non-pharmacist (staff, etc.)
  return navigationItems.filter((item) => {
    if (item.adminOnly) return false;
    if (item.href === "/medicine-inventory") return false;
    if (item.href === "/infertility") return false;
    if (item.href === "/admin/infertility-cash-tracking") return false;
    return true;
  });
}
