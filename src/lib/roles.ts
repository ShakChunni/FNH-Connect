/**
 * Role-based Access Control System
 *
 * System Roles (User.role) - These are stored in the database:
 * - system-admin: Full system access, can manage everything
 * - admin: Administrative access, cannot manage users
 * - receptionist: Limited access - dashboard, general-admission, pathology, and Dr Sufia Khatun chamber
 * - medicine-pharmacist: Limited access - dashboard and medicine-inventory only
 * - staff: Regular staff access, limited to their department/patient data
 *
 * Note: We also handle legacy formats like "SysAdmin", "System Admin", etc.
 *
 * Hospital Roles (Staff.role):
 * - System Admin, Admin, Doctor, Nurse, PIC, Receptionist, Pharmacist, etc.
 */

// System roles - canonical values (lowercase with hyphens)
export enum SystemRole {
  SYSTEM_ADMIN = "system-admin",
  ADMIN = "admin",
  RECEPTIONIST = "receptionist",
  RECEPTIONIST_INFERTILITY = "receptionist-infertility",
  MEDICINE_PHARMACIST = "medicine-pharmacist",
  STAFF = "staff",
}

// Hospital/Staff roles (display names)
export enum HospitalRole {
  SYSTEM_ADMIN = "System Admin",
  ADMIN = "Admin",
  DOCTOR = "Doctor",
  NURSE = "Nurse",
  PIC = "PIC",
  RECEPTIONIST = "Receptionist",
  PHARMACIST = "Pharmacist",
}

// Routes that receptionists can access
// Data-level filtering for patient-records is enforced in API routes:
// - receptionist: non-infertility patients only
// - receptionist-infertility: infertility patients only
export const BASE_RECEPTIONIST_ALLOWED_ROUTES = [
  "/dashboard",
  "/general-admission",
  "/pathology",
  "/doctor-chamber",
  "/patient-records",
  "/profile",
  "/api/dashboard",
  "/api/general-admission",
  "/api/pathology",
  "/api/patient-records",
  "/api/profile",
  "/api/auth", // Auth routes are always allowed
  "/api/staff", // Staff/doctors list for dropdowns
  "/api/hospitals", // Hospitals list for dropdowns
  "/api/patients", // Patient data
  "/api/admissions",
  "/api/pathology-patients",
  "/api/doctor-chamber",
  "/api/departments",
  "/api/shifts",
  "/login",
];

// Routes specific to infertility portal receptionists
// Regular receptionists logging into infertility portal also use these
export const INFERTILITY_RECEPTIONIST_ALLOWED_ROUTES = [
  "/infertility",
  "/profile",
  "/api/infertility",
  "/api/infertility-patients",
  "/api/infertility/cash-tracking",
  // Patient Records page in the infertility portal (/infertility/patient-records)
  // is covered by the "/infertility" prefix above; this exposes its data API.
  // Results are scoped to infertility patients (see /api/patient-records).
  "/api/patient-records",
  "/api/profile",
  "/api/auth",
  "/api/staff",
  "/api/hospitals",
  "/api/patients",
  "/login",
];

export type PortalAccessType = "general" | "infertility";

export function getAvailablePortals(role: string): PortalAccessType[] {
  const normalizedRole = normalizeRole(role);

  if (normalizedRole === SystemRole.RECEPTIONIST_INFERTILITY) {
    return ["infertility"];
  }

  if (
    normalizedRole === SystemRole.RECEPTIONIST ||
    normalizedRole === SystemRole.SYSTEM_ADMIN ||
    normalizedRole === SystemRole.ADMIN
  ) {
    return ["general", "infertility"];
  }

  return ["general"];
}

export function canAccessPortal(
  role: string,
  portal: PortalAccessType,
): boolean {
  return getAvailablePortals(role).includes(portal);
}

export function getReceptionistAllowedRoutes(
  role: string,
  portal: PortalAccessType = "general",
): string[] {
  const normalizedRole = normalizeRole(role);

  if (normalizedRole === SystemRole.RECEPTIONIST_INFERTILITY) {
    return [...INFERTILITY_RECEPTIONIST_ALLOWED_ROUTES];
  }

  if (portal === "infertility") {
    return [...INFERTILITY_RECEPTIONIST_ALLOWED_ROUTES];
  }

  return [...BASE_RECEPTIONIST_ALLOWED_ROUTES];
}

// Routes that medicine-pharmacist can access
export const PHARMACIST_ALLOWED_ROUTES = [
  "/medicine-inventory",
  "/profile",
  "/api/medicine-inventory",
  "/api/profile",
  "/api/auth", // Auth routes are always allowed
  "/api/patients", // Patient lookup for sales
  "/api/patient-records", // Patient search endpoint used by medicine inventory
];

/**
 * Normalize role string to check against canonical values
 * Handles various formats: "system-admin", "SysAdmin", "System Admin", "systemadmin", etc.
 */
export function normalizeRole(role: string): string {
  const lower = role.toLowerCase().replace(/[\s_-]/g, "");

  // Map to canonical values
  if (lower === "systemadmin" || lower === "sysadmin") {
    return SystemRole.SYSTEM_ADMIN;
  }
  if (lower === "admin" || lower === "administrator") {
    return SystemRole.ADMIN;
  }
  if (lower === "receptionistinfertility") {
    return SystemRole.RECEPTIONIST_INFERTILITY;
  }
  if (lower === "receptionist") {
    return SystemRole.RECEPTIONIST;
  }
  if (lower === "medicinepharmacist" || lower === "pharmacist") {
    return SystemRole.MEDICINE_PHARMACIST;
  }
  if (lower === "staff" || lower === "employee") {
    return SystemRole.STAFF;
  }

  return role; // Return as-is if no match
}

/**
 * Check if user has admin privileges (system-admin or admin)
 */
export function isAdminRole(role: string): boolean {
  const normalized = normalizeRole(role);
  return (
    normalized === SystemRole.SYSTEM_ADMIN || normalized === SystemRole.ADMIN
  );
}

/**
 * Check if user has system admin privileges
 */
export function isSystemAdminRole(role: string): boolean {
  return normalizeRole(role) === SystemRole.SYSTEM_ADMIN;
}

/**
 * Check if user has receptionist role (any receptionist type)
 */
export function isReceptionistRole(role: string): boolean {
  const normalized = normalizeRole(role);
  return (
    normalized === SystemRole.RECEPTIONIST ||
    normalized === SystemRole.RECEPTIONIST_INFERTILITY
  );
}

/**
 * Check if user has receptionist-infertility role
 */
export function isReceptionistInfertilityRole(role: string): boolean {
  return normalizeRole(role) === SystemRole.RECEPTIONIST_INFERTILITY;
}

/**
 * Check if user has staff privileges
 */
export function isStaffRole(role: string): boolean {
  return normalizeRole(role) === SystemRole.STAFF;
}

/**
 * Get role display name
 */
export function getRoleDisplayName(role: string): string {
  const normalized = normalizeRole(role);

  switch (normalized) {
    case SystemRole.SYSTEM_ADMIN:
      return "System Administrator";
    case SystemRole.ADMIN:
      return "Administrator";
    case SystemRole.RECEPTIONIST:
      return "Receptionist";
    case SystemRole.RECEPTIONIST_INFERTILITY:
      return "Receptionist (Infertility)";
    case SystemRole.MEDICINE_PHARMACIST:
      return "Pharmacist";
    case SystemRole.STAFF:
      return "Staff";
    default:
      return role;
  }
}

/**
 * Check if user can access admin routes
 */
export function canAccessAdminRoutes(userRole: string): boolean {
  return isAdminRole(userRole);
}

/**
 * Check if user can manage users
 * Restricted to system-admin only; normal admins cannot create/edit/reset users.
 */
export function canManageUsers(userRole: string): boolean {
  return isSystemAdminRole(userRole);
}

/**
 * Check if user can add and edit staff who have no login account.
 * Normal admins can do this, but never for admin jobs, and they cannot change a job.
 */
export function canManageStaffRecords(userRole: string): boolean {
  return isAdminRole(userRole);
}

/**
 * Check if user can access system settings
 */
export function canAccessSystemSettings(userRole: string): boolean {
  return isAdminRole(userRole);
}

/**
 * Check if user can view activity logs. Restricted to system-admin only.
 */
export function canViewActivityLogs(userRole: string): boolean {
  return isSystemAdminRole(userRole);
}

/**
 * Check if a receptionist can access a given path
 */
export function canReceptionistAccessPath(
  pathname: string,
  role: string,
  portal: PortalAccessType = "general",
): boolean {
  return getReceptionistAllowedRoutes(role, portal).some(
    (route) => pathname === route || pathname.startsWith(route + "/"),
  );
}

/**
 * Check if user has pharmacist role
 */
export function isPharmacistRole(role: string): boolean {
  return normalizeRole(role) === SystemRole.MEDICINE_PHARMACIST;
}

/**
 * Check if a pharmacist can access a given path
 */
export function canPharmacistAccessPath(pathname: string): boolean {
  return PHARMACIST_ALLOWED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(route + "/"),
  );
}

/**
 * Get default landing route for authenticated users by role
 */
export function getDefaultRouteForRole(
  userRole: string,
  portal: PortalAccessType = "general",
): string {
  if (portal === "infertility") {
    return "/infertility";
  }

  return isPharmacistRole(userRole) ? "/medicine-inventory" : "/dashboard";
}

/** Shared coarse route policy. Resource ownership/filtering remains in handlers. */
export function canAccessApplicationPath(
  role: string,
  portal: PortalAccessType,
  pathname: string,
  method = "GET",
): boolean {
  const normalized = normalizeRole(role);
  if (!(Object.values(SystemRole) as string[]).includes(normalized)) return false;
  if (!canAccessPortal(normalized, portal)) return false;
  const path = pathname.replace(/\/+$/, "") || "/";
  const matches = (prefix: string) => path === prefix || path.startsWith(prefix + "/");
  if (matches("/api") && method.toUpperCase() === "DELETE" && !isAdminRole(normalized)) {
    return false;
  }
  if (path === "/api/staff/doctors" && method.toUpperCase() === "POST") {
    return isAdminRole(normalized) || isReceptionistRole(normalized);
  }
  if (matches("/api/auth") || path === "/api/shifts/end" || path === "/login" || path === "/") return true;
  if (path === "/cash-handover" || path === "/api/cash-handover") {
    return isAdminRole(normalized) || isReceptionistRole(normalized) || isStaffRole(normalized);
  }

  const infertility = ["/infertility", "/api/infertility", "/api/infertility-patients", "/admin/infertility-cash-tracking", "/api/admin/infertility-cash-tracking"];
  const general = ["/dashboard", "/general-admission", "/pathology", "/doctor-chamber", "/medicine-inventory", "/patient-records", "/admin/cash-tracking", "/api/dashboard", "/api/general-admission", "/api/pathology", "/api/pathology-patients", "/api/admissions", "/api/doctor-chamber", "/api/medicine-inventory", "/api/admin/cash-tracking"];
  if (portal === "general" && infertility.some(matches)) return false;
  if (portal === "infertility" && general.some(matches)) return false;
  if (matches("/admin/activity-logs") || matches("/api/admin/activity-logs")) {
    return canViewActivityLogs(normalized);
  }
  if (path === "/admin/user-management") return canManageStaffRecords(normalized);
  if (matches("/api/admin/user-management/staff") && method.toUpperCase() !== "DELETE") {
    return canManageStaffRecords(normalized);
  }
  if (matches("/admin/user-management") || matches("/api/admin/user-management")) {
    return canManageUsers(normalized);
  }
  if (matches("/admin") || matches("/api/admin") || matches("/infertility/cash-tracking") || matches("/api/dashboard/admin-shifts")) {
    return isAdminRole(normalized);
  }
  if (isReceptionistRole(normalized)) {
    return canReceptionistAccessPath(path, normalized, portal);
  }
  if (isPharmacistRole(normalized)) {
    // Pharmacy uses the limited patient search projection, never full clinical records.
    if (matches("/api/patient-records")) return path === "/api/patient-records" && method === "GET";
    return canPharmacistAccessPath(path);
  }
  // Staff retain ordinary clinical workflows; administrative paths are denied above.
  return true;
}

/** Return NaN for partial, signed, fractional, zero, or unsafe database IDs. */
export function parsePositiveIntegerId(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) return NaN;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed <= 2147483647 ? parsed : NaN;
}
