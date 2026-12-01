import { consumeRateLimit, getApiRateLimitOptions } from "./rateLimit";
import type { NextResponse } from "next/server";
import { canAccessApplicationPath, getAvailablePortals, type PortalAccessType } from "./roles";
import { operationalError } from "./operationalError";

/** Always pass the user returned by the database-backed session validator. */
export async function authorizeAPIRequest(
  user: { id: number; role: string; portal?: PortalAccessType } | null,
  pathname: string,
  method = "GET",
): Promise<NextResponse | null> {
  if (!user) {
    return operationalError("session_required", pathname);
  }
  if (!canAccessApplicationPath(user.role, user.portal ?? "general", pathname, method)) {
    const otherPortalAllows = getAvailablePortals(user.role).some(portal => canAccessApplicationPath(user.role, portal, pathname, method));
    return operationalError(otherPortalAllows ? "portal_required" : "role_required", pathname);
  }
  try {
    const rate = await consumeRateLimit(getApiRateLimitOptions(user.id));
    if (!rate.allowed) {
      return operationalError("rate_limited", pathname, { "Retry-After": String(rate.retryAfter) });
    }
  } catch {
    return operationalError("unavailable", pathname);
  }
  return null;
}

export { parsePositiveIntegerId } from "./roles";
