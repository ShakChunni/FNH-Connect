/* eslint-disable @typescript-eslint/no-require-imports -- CJS loads allow persistence stubs without live services. */
import { strict as assert } from "node:assert";
import { AsyncLocalStorage } from "node:async_hooks";
import Module from "node:module";
import jwt from "jsonwebtoken";
import { NextRequest } from "next/server";
import { getPagePortal, PORTAL_CONTEXT_HEADER } from "../src/lib/portalContext";
import {
  createSessionToken, verifySessionToken, isSessionExpired, sessionAbsoluteExpiry,
  sessionCookieOptions, digestSessionToken,
} from "../src/lib/sessionSecurity";

// Exercise real handlers with a synthetic database; no external services are used.
const originalLoad = (Module as any)._load;
const now = Date.now();
let token: string | undefined;
let row: any;
let loginUser: any;
let databaseFailure = false;
let refreshCount = 0;
let limiterFailure = false;
let limiterAllowed = true;
let investigationSaves = 0;
let beforeSwitchLock: (() => void) | undefined;
const requestHeaders = new AsyncLocalStorage<Headers>();
const passwordComparisons: { password: string; hash: string }[] = [];
const readStoredToken = (): string | undefined => row?.token;
const db: any = {
  session: {
    findFirst: async ({ where }: { where: { token?: { in: string[] } } }) => {
      if (databaseFailure) throw new Error("private database URL");
      return row && where.token?.in.includes(row.token) ? { ...row } : null;
    },
    updateMany: async ({ data, where }: any) => {
      if (!row || (where.token && row.token !== where.token)
          || (where.expiresAt?.gt && row.expiresAt <= where.expiresAt.gt)) return { count: 0 };
      Object.assign(row, data);
      if (data.expiresAt) refreshCount++;
      return { count: 1 };
    },
    findUniqueOrThrow: async () => { if (!row) throw new Error("missing"); return { ...row }; },
    delete: async ({ where }: { where: { id: string; token?: string } }) => {
      assert.equal(where.id, row?.id);
      if (where.token) assert.equal(where.token, row?.token);
      row = null;
    },
    findMany: async () => [],
    create: async ({ data }: any) => { row = { ...data, id: "new-session", user: loginUser, createdAt: new Date() }; return row; },
    update: async ({ data }: any) => { Object.assign(row, data); return row; },
  },
  activityLog: { updateMany: async () => ({ count: 0 }), create: async () => ({}) },
  user: { findUnique: async () => { if (databaseFailure) throw new Error("private login database URL"); return loginUser; } },
  $executeRaw: async () => { beforeSwitchLock?.(); },
  $transaction: async (fn: any) => fn(db),
};
(Module as any)._load = function (request: string, ...args: any[]) {
  if (request === "bcrypt") return { compare: async (password: string, hash: string) => {
    passwordComparisons.push({ password, hash });
    return password === "correct";
  } };
  if (request === "@/lib/rateLimit") return { consumeRateLimit: async () => {
    if (limiterFailure) throw new Error("private limiter database URL");
    return { allowed: limiterAllowed, retryAfter: 60 };
  } };
  if (request === "./rateLimit") return {
    consumeRateLimit: async () => ({ allowed: true, retryAfter: 0 }),
    getApiRateLimitOptions: (id: number) => ({ key: id }),
  };
  if (request === "@/services/infertilityService") return {
    createInfertilityTest: async () => { investigationSaves++; return { infertilityTest: { id: 12 } }; },
    getInfertilityTestById: async () => ({ id: 12 }),
    updateInfertilityPatientStatus: async () => ({ id: 9 }),
  };
  if (request === "@/services/pathologyService") return { getPathologyPatients: async () => ({ data: [], pagination: {} }) };
  if (request === "next/headers") return {
    cookies: async () => ({ get: (key: string) => ({ value: key === "session" ? token : "infertility" }) }),
    headers: async () => requestHeaders.getStore() ?? new Headers(),
  };
  if (request === "@/lib/prisma") return { prisma: db };
  if (request.includes("staffShiftClosureService")) return { closeActiveStaffCashShiftsIfNoUnexpiredSession: async () => null };
  if (request === "@/services/shiftService") return { shiftService: { ensureActiveShift: async () => {} } };
  if (request === "@/services/infertilityShiftService") return { infertilityShiftService: { ensureActiveShift: async () => {} } };
  if (request === "@/lib/securityActions") return {
    trackLoginAttempt: async () => {}, trackSuspiciousActivity: async () => {},
    getFailedLoginAttempts: async () => 0, getFailedLoginAttemptsForUser: async () => 0,
    checkIPBlock: async () => ({ isBlocked: false }), blockIP: async () => {},
  };
  return originalLoad.call(this, request, ...args);
};

async function main() {
  delete process.env.SECRET_KEY;
  delete process.env.SESSION_TOKEN_STORAGE;
  // Route imports must remain safe during builds without runtime secrets.
  const { POST: login } = require("../src/app/api/auth/login/route");
  const { GET: verify } = require("../src/app/api/auth/verify-session/route");
  const { POST: switchPortal } = require("../src/app/api/auth/switch-portal/route");
  const { POST: logout } = require("../src/app/api/auth/logout/route");
  const { getAuthenticatedUserForAPI } = require("../src/lib/auth-validation") as typeof import("../src/lib/auth-validation");
  assert.throws(() => verifySessionToken("unsigned"));
  process.env.SECRET_KEY = "synthetic-test-secret-never-used-in-production";
  const secret = process.env.SECRET_KEY;
  process.env.SESSION_TOKEN_STORAGE = "digest";
  process.env.SESSION_EXPIRATION_HOURS = "24";
  process.env.SESSION_ABSOLUTE_LIFETIME_HOURS = "168";
  token = createSessionToken({ userId: 1, portal: "general" }, now);
  const payload = verifySessionToken(token, now);
  assert.equal(payload.exp! - payload.iat!, 7 * 24 * 3600);
  assert.throws(() => verifySessionToken(jwt.sign({ userId: 1 }, secret, { algorithm: "HS384", expiresIn: 60 })));
  assert.throws(() => verifySessionToken(jwt.sign({ userId: 1 }, secret)));
  assert.throws(() => verifySessionToken(jwt.sign({ userId: 1 }, secret, { expiresIn: -1 })));
  const user = { password: "$2b$12$synthetic-stored-user-password-hash", id: 1, username: "test", role: "system-admin", isActive: true, staffId: 1,
    staff: { id: 1, firstName: "Test", lastName: "User", fullName: "Test User", role: "operator", isActive: true } };
  row = { id: "session-1", token, user, portal: "general", createdAt: new Date(now), expiresAt: new Date(now + 30 * 60_000) };
  assert.equal(isSessionExpired(row, payload, now), false);
  assert.equal(isSessionExpired({ ...row, expiresAt: new Date(now) }, payload, now), true);
  assert.equal(isSessionExpired({ ...row, createdAt: new Date(now - 8 * 24 * 3600_000) }, payload, now), true);
  const request = () => new NextRequest("http://localhost/api/auth/verify-session");
  const refreshed = await verify(request());
  assert.equal(refreshed.status, 200);
  assert.equal((await refreshed.json()).user.portal, "general", "client portal cookie is not authority");
  assert.equal(refreshCount, 1);
  assert.equal(refreshed.cookies.get("session"), undefined, "refresh cannot overwrite concurrent portal switch cookies");
  assert.ok(row.expiresAt.getTime() <= sessionAbsoluteExpiry(row, payload));
  assert.equal((await verify(request())).status, 200);
  assert.equal((await getAuthenticatedUserForAPI())?.portal, "general");
  assert.equal(refreshCount, 1, "fresh sessions are not repeatedly rewritten");
  const legacyToken = jwt.sign({ userId: 1, portal: "general" }, secret, { expiresIn: 3600 });
  token = legacyToken;
  row.token = token;
  row.expiresAt = new Date(now + 20 * 60_000);
  await verify(request());
  assert.ok(row.expiresAt.getTime() <= verifySessionToken(token).exp! * 1000, "legacy token cannot outlive signed exp");
  row.expiresAt = new Date(now - 1);
  const switchRequest = new NextRequest("http://localhost/api/auth/switch-portal", {
    method: "POST", headers: { cookie: "csrf-token=test", "x-csrf-token": "test", "Content-Type": "application/json" },
    body: JSON.stringify({ portal: "general" }),
  });
  assert.equal((await switchPortal(switchRequest)).status, 401, "same-portal shortcut must check expiry");
  row = null;
  assert.equal((await verify(request())).status, 401, "revocation is enforced");
  databaseFailure = true;
  const failed = await verify(request());
  assert.equal(failed.status, 500);
  assert.equal((await failed.json()).error, "Session verification failed");
  assert.equal(failed.cookies.get("session"), undefined);
  databaseFailure = false;
  const loginRequest = (password = "correct") => new NextRequest("http://localhost/api/auth/login", { method: "POST",
    headers: { cookie: "csrf-token=test", "x-csrf-token": "test", "Content-Type": "application/json" },
    body: JSON.stringify({ username: "test", password, portal: "general" }) });
  for (const candidate of [null, { ...user, isActive: false }, { ...user, staff: { ...user.staff, isActive: false } }]) {
    loginUser = candidate;
    const comparisonCount = passwordComparisons.length;
    const result = await login(loginRequest());
    assert.equal(passwordComparisons.length, comparisonCount + 1, "missing/inactive users incur one bcrypt comparison");
    const comparison = passwordComparisons.at(-1)!;
    if (!candidate) {
      assert.match(comparison.hash, /^\$2b\$12\$/);
      assert.notEqual(comparison.hash, user.password, "missing username uses fixed cost-12 dummy hash");
    } else {
      assert.equal(comparison.hash, candidate.password, "inactive accounts compare stored password before rejection");
    }
    assert.equal(result.status, 401);
    assert.equal((await result.json()).error, "Invalid username or password");
  }
  loginUser = user;
  const beforeWrongPassword = passwordComparisons.length;
  assert.equal((await login(loginRequest("incorrect"))).status, 401);
  assert.equal(passwordComparisons.length, beforeWrongPassword + 1);
  assert.deepEqual(passwordComparisons.at(-1), { password: "incorrect", hash: user.password });
  const successfulLogin = await login(loginRequest());
  assert.equal(successfulLogin.status, 200);
  assert.deepEqual(passwordComparisons.at(-1), { password: "correct", hash: user.password });
  const freshToken: string = successfulLogin.cookies.get("session")!.value;
  token = freshToken;
  assert.equal(row.token, digestSessionToken(freshToken), "login writes a digest and issues the original cookie");
  row.expiresAt = new Date(now + 30 * 60_000);
  const refreshesBeforeDigest = refreshCount;
  assert.equal((await verify(request())).status, 200);
  assert.equal(refreshCount, refreshesBeforeDigest + 1, "digest sessions still refresh");
  assert.equal((await getAuthenticatedUserForAPI())?.portal, "general");
  const switchRequestForRace = (portal = "infertility") => new NextRequest("http://localhost/api/auth/switch-portal", {
    method: "POST", headers: { cookie: "csrf-token=test", "x-csrf-token": "test", "Content-Type": "application/json" },
    body: JSON.stringify({ portal }),
  });
  const switches = await Promise.all([switchPortal(switchRequestForRace()), switchPortal(switchRequestForRace("general"))]);
  assert.deepEqual(switches.map((r: Response) => r.status), [200, 200]);
  for (const response of switches) {
    assert.equal(response.headers.has("set-cookie"), false, "a switch in any tab leaves the shared cookies alone");
  }
  const hsiSwitch = await switchPortal(switchRequestForRace());
  assert.equal((await hsiSwitch.json()).user.portal, "infertility");
  assert.equal(row.token, digestSessionToken(freshToken));
  assert.equal((await verify(request())).status, 200, "same cookie is valid after switching");
  const tab = (portal: string) => requestHeaders.run(new Headers({ [PORTAL_CONTEXT_HEADER]: portal }), getAuthenticatedUserForAPI);
  const [general, hsi] = await Promise.all([tab("general"), tab("infertility")]);
  assert.ok(general && hsi);
  assert.equal(general.portal, "general");
  assert.equal(hsi.portal, "infertility");
  assert.equal(general.sessionId, hsi.sessionId);
  assert.equal((await tab("invalid"))?.portal, "infertility", "invalid hints do not replace the default");
  const { middleware } = require("../src/middleware") as typeof import("../src/middleware");
  const hsiTestRoute = require("../src/app/api/infertility-patients/tests/route") as typeof import("../src/app/api/infertility-patients/tests/route");
  const hsiReceiptRoute = require("../src/app/api/infertility-patients/tests/[id]/route") as typeof import("../src/app/api/infertility-patients/tests/[id]/route");
  const hsiStatusRoute = require("../src/app/api/infertility-patients/[id]/status/route") as typeof import("../src/app/api/infertility-patients/[id]/status/route");
  const generalRoute = require("../src/app/api/pathology-patients/route") as typeof import("../src/app/api/pathology-patients/route");
  const requestInTab = (path: string, method: string, portal: string, json?: unknown, csrf = "test") => new NextRequest(`http://localhost${path}`, {
    method,
    body: json ? JSON.stringify(json) : undefined,
    headers: { [PORTAL_CONTEXT_HEADER]: portal, cookie: `session=${token}; csrf-token=test`, "x-csrf-token": csrf, "Content-Type": "application/json" },
  });
  const inTab = <T>(request: NextRequest, handler: (request: NextRequest) => T) => requestHeaders.run(request.headers, () => handler(request));
  assert.equal(getPagePortal("/infertility/patient-records"), "infertility");
  assert.equal(getPagePortal("/admin/infertility-cash-tracking"), "infertility");
  assert.equal(getPagePortal("/pathology", new URLSearchParams("portal=infertility")), "general", "clinical URL overrides conflicting query");
  assert.equal(getPagePortal("/profile", new URLSearchParams("portal=infertility")), "infertility");
  const navigation = await middleware(requestInTab("/infertility", "GET", "general"));
  assert.equal(navigation.headers.get(`x-middleware-request-${PORTAL_CONTEXT_HEADER}`), "infertility");
  assert.equal((await middleware(requestInTab("/pathology", "GET", "infertility"))).headers.get(`x-middleware-request-${PORTAL_CONTEXT_HEADER}`), "general");
  const testPath = "/api/infertility-patients/tests";
  const investigation = { infertilityPatientId: 9, subjectType: "PATIENT", selectedTests: ["Synthetic Panel"], testCharge: 100, grandTotal: 100, paidAmount: 75, dueAmount: 25, orderedById: 1 };
  const createInvestigation = (portal: string, csrf = "test") => requestInTab(testPath, "POST", portal, investigation, csrf);
  row.user = { ...user, role: "receptionist" };
  const [createdInvestigation, generalList] = await Promise.all([
    inTab(createInvestigation("infertility"), hsiTestRoute.POST),
    inTab(requestInTab("/api/pathology-patients", "GET", "general"), generalRoute.GET),
  ]);
  assert.equal(createdInvestigation.status, 201);
  assert.equal(createdInvestigation.cookies.get("csrf-token")?.value, "test", "saving cannot rotate another tab's CSRF token");
  assert.equal(generalList.status, 200);
  const statusRequest = requestInTab("/api/infertility-patients/9/status", "PATCH", "infertility", { status: "Investigation Ordered" });
  assert.equal((await inTab(statusRequest, (req) => hsiStatusRoute.PATCH(req, { params: Promise.resolve({ id: "9" }) }))).status, 200);
  const receipt = requestInTab(`${testPath}/12`, "GET", "infertility");
  assert.equal((await inTab(receipt, (req) => hsiReceiptRoute.GET(req, { params: Promise.resolve({ id: "12" }) }))).status, 200);
  assert.equal((await inTab(createInvestigation("general"), hsiTestRoute.POST)).status, 403);
  assert.equal((await middleware(createInvestigation("infertility", "invalid"))).status, 403);
  assert.equal((await inTab(createInvestigation("infertility", "invalid"), hsiTestRoute.POST)).status, 403);
  assert.equal(investigationSaves, 1, "denied requests do not reach billing");
  row.user = { ...user, role: "receptionist-infertility" };
  assert.equal((await tab("general"))?.portal, "infertility", "HSI-only user cannot select General context");
  assert.equal((await switchPortal(switchRequestForRace("general"))).status, 403);
  row.user = { ...user, role: "medicine-pharmacist" };
  row.portal = "general";
  assert.equal((await tab("infertility"))?.portal, "general", "database role changes still apply to an open tab");
  row.user = user;
  const saved = row;
  beforeSwitchLock = () => { row = null; };
  const errorLog = console.error;
  console.error = () => {};
  try { assert.equal((await switchPortal(switchRequestForRace())).status, 409, "a revoked session cannot switch under the cash lock"); }
  finally { console.error = errorLog; beforeSwitchLock = undefined; row = saved; }
  const logoutRequest = new NextRequest("http://localhost/api/auth/logout", {
    method: "POST", headers: { cookie: "csrf-token=test", "x-csrf-token": "test" },
  });
  token = row.token;
  assert.equal((await verify(request())).status, 401, "a stored digest is not a valid cookie");
  await logout(logoutRequest);
  assert.equal(row.token, token, "a stored digest cannot revoke a session either");
  token = freshToken;
  assert.equal((await logout(logoutRequest)).status, 200);
  assert.equal(row, null, "logout revokes a digest-backed session");
  assert.equal((await verify(request())).status, 401);

  delete process.env.SESSION_TOKEN_STORAGE;
  const legacyLogin = await login(loginRequest());
  assert.equal(legacyLogin.status, 200);
  token = legacyLogin.cookies.get("session")!.value;
  assert.equal(readStoredToken(), token, "rolling-deploy compatibility mode writes a legacy token");
  process.env.SESSION_TOKEN_STORAGE = "digest";
  assert.equal((await verify(request())).status, 200, "digest mode still reads an existing legacy session");
  const upgradedSwitch = await switchPortal(switchRequestForRace());
  assert.equal(upgradedSwitch.status, 200);
  assert.equal(upgradedSwitch.headers.has("set-cookie"), false);
  assert.equal(readStoredToken(), token, "active legacy sessions continue working until the next login");
  limiterAllowed = false;
  assert.equal((await login(loginRequest())).status, 429);
  limiterAllowed = true;
  limiterFailure = true;
  const unavailable = await login(loginRequest());
  assert.equal(unavailable.status, 503);
  assert.equal((await unavailable.json()).error.includes("private"), false);
  limiterFailure = false;
  databaseFailure = true;
  const loginFailure = await login(loginRequest());
  assert.equal(loginFailure.status, 500);
  assert.equal((await loginFailure.json()).error, "An error occurred during login");
  databaseFailure = false;
  delete process.env.SECRET_KEY;
  assert.equal(await getAuthenticatedUserForAPI(), null);
  assert.equal((await login(loginRequest())).status, 500);
  assert.equal((await verify(request())).status, 401);
  Object.assign(process.env, { NODE_ENV: "production", SESSION_COOKIE_SECURE: "false", SESSION_COOKIE_HTTP_ONLY: "false" });
  assert.equal(sessionCookieOptions().secure, true);
  assert.equal(sessionCookieOptions().httpOnly, true);
  console.log("Session security validation passed");
}
main().finally(() => { (Module as any)._load = originalLoad; }).catch(error => { console.error(error); process.exitCode = 1; });
