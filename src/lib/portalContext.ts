import { canAccessPortal, type PortalAccessType } from "./roles";

export const PORTAL_CONTEXT_HEADER = "x-fnh-portal";

const matchesPath = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/** Clinical pages are scoped by their URL, including when opened in a new tab. */
export function getPagePortal(path: string, query?: URLSearchParams): PortalAccessType | undefined {
  if (matchesPath(path, "/infertility") || matchesPath(path, "/admin/infertility-cash-tracking")) {
    return "infertility";
  }
  if (["/dashboard", "/pathology", "/general-admission", "/doctor-chamber", "/medicine-inventory", "/patient-records", "/admin/cash-tracking"].some((prefix) => matchesPath(path, prefix))) {
    return "general";
  }
  if (matchesPath(path, "/profile") || matchesPath(path, "/admin") || path === "/cash-handover") {
    const requested = query?.get("portal");
    if (requested === "infertility" || requested === "general") return requested;
  }
}

/** A portal hint selects context, never grants a role or authorises a route. */
export function resolvePortalContext(role: string, fallback: PortalAccessType, requested?: string | null): PortalAccessType {
  if ((requested === "general" || requested === "infertility") && canAccessPortal(role, requested)) {
    return requested;
  }
  return fallback;
}

export function getBrowserPortal(): PortalAccessType | undefined {
  if (typeof window === "undefined") return;
  return getPagePortal(window.location.pathname, new URLSearchParams(window.location.search));
}

export function sharedPortalHref(path: string, portal?: PortalAccessType | null): string {
  return portal ? `${path}?portal=${portal}` : path;
}
