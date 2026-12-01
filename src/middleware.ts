import { NextRequest, NextResponse } from "next/server";
import {
  validateCSRFToken,
  generateCSRFToken,
  setCSRFCookie,
} from "./lib/csrfProtection";
import { jwtVerify } from "jose";
import { getClientIP } from "./lib/clientIp";
import { getDefaultRouteForRole, canAccessApplicationPath, normalizeRole, SystemRole } from "./lib/roles";
import { getPagePortal, PORTAL_CONTEXT_HEADER, resolvePortalContext } from "./lib/portalContext";
import { operationalError } from "./lib/operationalError";

// === CONFIGURATION ===
const SECRET_ENV = process.env.SECRET_KEY;
const SECRET_KEY = SECRET_ENV
  ? new TextEncoder().encode(SECRET_ENV)
  : undefined;

// Rate Limiting Configuration (from environment variables)
const RATE_LIMIT_WINDOW =
  (parseInt(process.env.RATE_LIMIT_WINDOW_MINUTES || "15") || 15) * 60 * 1000;
const RATE_LIMIT_MAX =
  parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || "500") || 500;
const API_RATE_LIMIT_WINDOW =
  (parseInt(process.env.API_RATE_LIMIT_WINDOW_MINUTES || "1") || 1) * 60 * 1000;
const API_RATE_LIMIT_MAX =
  parseInt(process.env.API_RATE_LIMIT_MAX_REQUESTS || "30") || 30;

// Memory Management Configuration
const MAX_MAP_SIZE = 200; // Reduced for tighter control
const CLEANUP_INTERVAL = 20 * 1000; // 20 seconds - aggressive cleanup
const BLOCKED_IP_SYNC_INTERVAL =
  (parseInt(process.env.BLOCKED_IP_SYNC_INTERVAL_SECONDS || "60") || 60) * 1000;

// === TYPE DEFINITIONS ===
type RateLimitEntry = {
  count: number;
  resetTime: number;
};

type SuspiciousEntry = {
  hits: number;
  paths: string[];
  lastHit: number;
};

type SecurityEvent = {
  ip: string;
  path: string;
  action: "SUSPICIOUS_PATH" | "RATE_LIMITED" | "BLOCKED";
  timestamp: number;
};

// === GLOBAL STATE (Edge Runtime Safe) ===
const globalForMiddleware = globalThis as unknown as {
  generalRateLimit?: Map<string, RateLimitEntry>;
  apiRateLimit?: Map<string, RateLimitEntry>;
  suspiciousIPs?: Map<string, SuspiciousEntry>;
  blockedIPs?: Set<string>;
  securityEvents?: SecurityEvent[];
  lastCleanupTime?: number;
  lastBlockedIPSync?: number;
  totalRequestsProcessed?: number;
};

// Initialize maps
if (!globalForMiddleware.generalRateLimit) {
  globalForMiddleware.generalRateLimit = new Map();
}
if (!globalForMiddleware.apiRateLimit) {
  globalForMiddleware.apiRateLimit = new Map();
}
if (!globalForMiddleware.suspiciousIPs) {
  globalForMiddleware.suspiciousIPs = new Map();
}
if (!globalForMiddleware.blockedIPs) {
  globalForMiddleware.blockedIPs = new Set();
}
if (!globalForMiddleware.securityEvents) {
  globalForMiddleware.securityEvents = [];
}
if (!globalForMiddleware.lastCleanupTime) {
  globalForMiddleware.lastCleanupTime = 0;
}
if (!globalForMiddleware.lastBlockedIPSync) {
  globalForMiddleware.lastBlockedIPSync = 0;
}
if (!globalForMiddleware.totalRequestsProcessed) {
  globalForMiddleware.totalRequestsProcessed = 0;
}

const generalRateLimit = globalForMiddleware.generalRateLimit;
const apiRateLimit = globalForMiddleware.apiRateLimit;
const suspiciousIPs = globalForMiddleware.suspiciousIPs;
const blockedIPs = globalForMiddleware.blockedIPs;
const securityEvents = globalForMiddleware.securityEvents;

// === SUSPICIOUS PATH PATTERNS ===
const SUSPICIOUS_PATTERNS = [
  ".env",
  "config.json",
  "credentials",
  "secrets.json",
  "laravel_session",
  "XDEBUG_SESSION",
  "owa/auth",
  "remote/fgt",
  "vendor/phpunit",
  "api/v1/cmd",
  "invoker/readonly",
  "system_api.php",
  "shell.jsp",
  "cmd.jsp",
  "webshell",
  "eval.php",
  "c99.php",
  ".aws/credentials",
  "backup.sql",
  "database.sql",
  ".git/config",
  "sftp-config.json",
  "docker-compose",
  "Dockerfile",
  "terraform.tfstate",
  "swagger",
  "vpn/../",
  ".htaccess",
  ".htpasswd",
  "web-console",
  "jmx-console",
  "phpmyadmin",
  "adminer",
];

// === UTILITY FUNCTIONS ===

function isSuspiciousPath(pathname: string): boolean {
  const lowerPath = pathname.toLowerCase();
  return SUSPICIOUS_PATTERNS.some((pattern) =>
    lowerPath.includes(pattern.toLowerCase()),
  );
}

// === MEMORY MANAGEMENT ===
function pruneMap(
  map: Map<string, RateLimitEntry>,
  now: number,
  maxSize: number,
) {
  // Remove expired entries
  let removed = 0;
  for (const [key, value] of map.entries()) {
    if (now > value.resetTime) {
      map.delete(key);
      removed++;
    }
  }

  // If still too large, remove oldest entries
  if (map.size > maxSize) {
    const entries = Array.from(map.entries());
    entries.sort((a, b) => a[1].resetTime - b[1].resetTime);
    const toRemove = entries.slice(0, map.size - maxSize);
    toRemove.forEach(([key]) => map.delete(key));
    removed += toRemove.length;
  }

  return removed;
}

function cleanupMaps(now: number) {
  const lastCleanup = globalForMiddleware.lastCleanupTime || 0;

  if (now - lastCleanup < CLEANUP_INTERVAL) {
    return;
  }

  globalForMiddleware.lastCleanupTime = now;

  // Cleanup rate limit maps
  const generalRemoved = pruneMap(generalRateLimit, now, MAX_MAP_SIZE);
  const apiRemoved = pruneMap(apiRateLimit, now, MAX_MAP_SIZE);

  // Cleanup suspicious IPs (remove entries older than 1 hour)
  const oneHourAgo = now - 60 * 60 * 1000;
  let suspiciousRemoved = 0;
  for (const [ip, entry] of suspiciousIPs.entries()) {
    if (entry.lastHit < oneHourAgo) {
      suspiciousIPs.delete(ip);
      suspiciousRemoved++;
    }
  }

  // Limit security events to last 1000
  if (securityEvents.length > 1000) {
    securityEvents.splice(0, securityEvents.length - 1000);
  }

  // Log cleanup stats in development
  if (process.env.NODE_ENV === "development") {
    console.log(
      `[Middleware Cleanup] General: ${generalRemoved}, API: ${apiRemoved}, Suspicious: ${suspiciousRemoved}, Events: ${securityEvents.length}, Total Requests: ${globalForMiddleware.totalRequestsProcessed}`,
    );
  }
}

// === RATE LIMITING ===
function recordRequest(
  map: Map<string, RateLimitEntry>,
  ip: string,
  windowMs: number,
  maxRequests: number,
  now: number,
): boolean {
  const entry = map.get(ip);

  if (!entry || now > entry.resetTime) {
    map.set(ip, { count: 1, resetTime: now + windowMs });
    return false;
  }

  entry.count++;
  return entry.count > maxRequests;
}

// === MIDDLEWARE HANDLER ===
export async function middleware(request: NextRequest) {
  const now = Date.now();
  const { pathname } = request.nextUrl;
  const normalizedPath = (() => {
    if (pathname === "/") {
      return "/";
    }

    const trimmed = pathname.replace(/\/+$/, "");
    return trimmed.length === 0 ? "/" : trimmed;
  })();
  const ip = getClientIP(request.headers);

  // === EXEMPTIONS FOR INTERNAL/CRON ENDPOINTS ===
  // Skip all middleware checks for internal API routes used by cron jobs
  if (
    pathname.startsWith("/api/internal/") ||
    pathname.startsWith("/api/security/")
  ) {
    return NextResponse.next();
  }

  // Increment request counter
  if (globalForMiddleware.totalRequestsProcessed !== undefined) {
    globalForMiddleware.totalRequestsProcessed++;
  }

  // Periodic cleanup
  cleanupMaps(now);

  // === 1. CHECK BLOCKED IPS ===
  if (ip !== "unknown" && blockedIPs.has(ip)) {
    return pathname.startsWith("/api/") ? operationalError("ip_blocked", pathname) : new NextResponse("Forbidden", { status: 403 });
  }

  // === 2. CHECK SUSPICIOUS PATHS ===
  if (isSuspiciousPath(pathname)) {
    // An unidentified client must never poison a shared "unknown" IP bucket.
    if (ip === "unknown") return new NextResponse("Not Found", { status: 404 });
    const entry = suspiciousIPs.get(ip) || { hits: 0, paths: [], lastHit: now };
    entry.hits++;
    entry.lastHit = now;

    if (!entry.paths.includes(pathname)) {
      entry.paths.push(pathname);
    }

    suspiciousIPs.set(ip, entry);

    // Log security event
    securityEvents.push({
      ip,
      path: pathname,
      action: "SUSPICIOUS_PATH",
      timestamp: now,
    });

    // Block after 3 suspicious hits
    if (entry.hits >= 3) {
      blockedIPs.add(ip);
      securityEvents.push({
        ip,
        path: pathname,
        action: "BLOCKED",
        timestamp: now,
      });
      return new NextResponse("Forbidden", { status: 403 });
    }

    return new NextResponse("Not Found", { status: 404 });
  }

  // === 3. RATE LIMITING ===
  const isAPIRoute = pathname.startsWith("/api");
  const rateMap = isAPIRoute ? apiRateLimit : generalRateLimit;
  const windowMs = isAPIRoute ? API_RATE_LIMIT_WINDOW : RATE_LIMIT_WINDOW;
  const maxRequests = isAPIRoute ? Math.max(500, API_RATE_LIMIT_MAX * 5) : RATE_LIMIT_MAX;

  // Authoritative API quotas are per-user in PostgreSQL; this is only coarse IP protection.
  const isRateLimited = ip !== "unknown" && recordRequest(rateMap, ip, windowMs, maxRequests, now);

  if (isRateLimited) {
    securityEvents.push({
      ip,
      path: pathname,
      action: "RATE_LIMITED",
      timestamp: now,
    });
    return isAPIRoute ? operationalError("rate_limited", pathname) : new NextResponse("Too Many Requests", { status: 429 });
  }

  // === 4. CSRF PROTECTION ===
  const method = request.method;
  const isStateMutating = ["POST", "PUT", "DELETE", "PATCH"].includes(method);
  const isAuthRoute = pathname.startsWith("/api/auth");

  if (isStateMutating && !isAuthRoute) {
    const isValid = validateCSRFToken(request);
    if (!isValid) {
      return operationalError("csrf_rejected", pathname);
    }
  }

  // === 5. SESSION VALIDATION & SMART REDIRECTS (Edge-Level) ===
  const sessionToken = request.cookies.get("session")?.value;
  let hasValidSession = false;
  let userRole: string | null = null;
  let userPortal: string = "general";

  if (sessionToken && SECRET_KEY) {
    try {
      const { payload } = await jwtVerify(sessionToken, SECRET_KEY, { algorithms: ["HS256"] });
      userRole = typeof payload.role === "string" ? payload.role : null;
      hasValidSession = !!userRole && (Object.values(SystemRole) as string[]).includes(normalizeRole(userRole));
      userPortal = (payload.portal as string) || "general";
    } catch (error) {
      hasValidSession = false;
      userRole = null;
      userPortal = "general";
    }
  }

  // Fallback to portal cookie if JWT doesn't have it (legacy sessions)
  if (!hasValidSession) {
    const portalCookie = request.cookies.get("portal")?.value;
    if (portalCookie) {
      userPortal = portalCookie;
    }
  }

  const portalAccess = userPortal === "infertility" ? "infertility" : "general";
  const authenticatedHomeRoute = getDefaultRouteForRole(userRole || "", portalAccess);
  const isLoginPage = normalizedPath === "/login";
  const isRootPath = normalizedPath === "/";

  // REDIRECT 1: Root path with valid session
  if (isRootPath && hasValidSession) {
    return NextResponse.redirect(new URL(authenticatedHomeRoute, request.url));
  }

  // REDIRECT 2: Root path without session → /login
  if (isRootPath && !hasValidSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Always allow login to render: only DB-backed client verification may redirect
  // away. A signed JWT alone cannot establish that a session was not revoked.

  // APIs authorize using current DB role and portal inside every handler. JWT
  // claims can be stale after a portal switch or administrative role change.
  const pagePortal = !isAPIRoute ? getPagePortal(normalizedPath, request.nextUrl.searchParams) : undefined;
  const navigationPortal = resolvePortalContext(userRole || "", portalAccess, pagePortal);
  if (!isAPIRoute && hasValidSession && !canAccessApplicationPath(userRole || "", navigationPortal, normalizedPath, method)) {
    return NextResponse.redirect(new URL(authenticatedHomeRoute, request.url));
  }

  // REDIRECT 6: Protected routes without session → /login
  const isPublicRoute = isLoginPage || isRootPath;
  const isProtectedRoute = !isAuthRoute && !isPublicRoute;

  if (isProtectedRoute && !hasValidSession) {
    if (isAPIRoute) {
      return operationalError("session_required", pathname);
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // === 6. PREPARE RESPONSE ===
  // Navigation gets its scope from the URL, not an incoming client header.
  // API handlers resolve the browser's hint against the current database role.
  let response = NextResponse.next();
  if (!isAPIRoute) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.delete(PORTAL_CONTEXT_HEADER);
    if (pagePortal) requestHeaders.set(PORTAL_CONTEXT_HEADER, pagePortal);
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Set CSRF token
  const existingToken = request.cookies.get("csrf-token");
  if (!existingToken) {
    const csrfToken = generateCSRFToken();
    setCSRFCookie(response, csrfToken);
  }

  return response;
}

// === EXPORT SECURITY DATA (for sync endpoint) ===
export function getSecurityData() {
  return {
    events: [...securityEvents],
    suspicious: Array.from(suspiciousIPs.entries()).map(([ip, data]) => ({
      ip,
      ...data,
    })),
    blocked: Array.from(blockedIPs),
  };
}

export function clearSecurityEvents() {
  securityEvents.length = 0;
}

export function addBlockedIP(ip: string) {
  blockedIPs.add(ip);
}

export function removeBlockedIP(ip: string) {
  blockedIPs.delete(ip);
}

export function syncBlockedIPs(ips: string[]) {
  blockedIPs.clear();
  ips.forEach((ip) => blockedIPs.add(ip));
}

export function getMiddlewareMetrics() {
  const generalUtilization = (generalRateLimit.size / MAX_MAP_SIZE) * 100;
  const apiUtilization = (apiRateLimit.size / MAX_MAP_SIZE) * 100;
  const suspiciousUtilization = (suspiciousIPs.size / MAX_MAP_SIZE) * 100;

  return {
    generalRateLimit: {
      size: generalRateLimit.size,
      maxSize: MAX_MAP_SIZE,
      utilizationPercent: Number.isFinite(generalUtilization)
        ? generalUtilization
        : 0,
    },
    apiRateLimit: {
      size: apiRateLimit.size,
      maxSize: MAX_MAP_SIZE,
      utilizationPercent: Number.isFinite(apiUtilization) ? apiUtilization : 0,
    },
    suspiciousIPs: {
      size: suspiciousIPs.size,
      maxSize: MAX_MAP_SIZE,
      utilizationPercent: Number.isFinite(suspiciousUtilization)
        ? suspiciousUtilization
        : 0,
    },
    blockedIPs: blockedIPs.size,
    totalRequestsProcessed: globalForMiddleware.totalRequestsProcessed ?? 0,
    lastCleanupTime: globalForMiddleware.lastCleanupTime ?? 0,
    lastBlockedIPSync: globalForMiddleware.lastBlockedIPSync ?? 0,
  };
}

// === MATCHER CONFIGURATION ===
export const config = {
  matcher: [
    "/api/:path*",
    "/((?!api/|_next/static/|_next/image|favicon\\.ico$|fnh-logo\\.(?:png|svg)$|hsi-logo\\.png$|tests\\.(?:json|xlsx)$).*)",
  ],
};
