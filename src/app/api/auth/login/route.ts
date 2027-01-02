import { getClientIP } from "@/lib/clientIp";
import { consumeRateLimit } from "@/lib/rateLimit";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { createSessionToken, sessionIdleMilliseconds, sessionAbsoluteMilliseconds, sessionCookieOptions, requireSessionSecret, verifySessionToken, storedSessionToken } from "@/lib/sessionSecurity";
import DeviceDetector from "node-device-detector";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import {
  validateCSRFToken,
  addCSRFTokenToResponse,
} from "@/lib/csrfProtection";
import { z } from "zod";
import {
  trackLoginAttempt,
  getFailedLoginAttempts,
  getFailedLoginAttemptsForUser,
  checkIPBlock,
  blockIP,
  trackSuspiciousActivity,
} from "@/lib/securityActions";
import type { SessionUser, LoginResponse, PortalType } from "@/types/auth";
import { shiftService } from "@/services/shiftService";
import {
  closeActiveStaffCashShiftsIfNoUnexpiredSession,
} from "@/services/staffShiftClosureService";
import { canAccessPortal, normalizeRole, SystemRole } from "@/lib/roles";

// Precomputed bcrypt cost-12 hash; missing usernames still incur password work.
// Its value grants no access because a persisted active user is always required.
const DUMMY_PASSWORD_HASH = "$2b$12$auUb/4l5W6Jek9x3rT1I5ue0WBOenzalI/3EgqoyiEy9FTQtfGWui";

class LoginRejection extends Error {
  constructor(message = "Invalid username or password", readonly status = 401) {
    super(message);
  }
}

// ✅ Zod schema for login validation
const loginSchema = z.object({
  username: z.string().min(1, "Username is required").trim(),
  password: z.string().min(1, "Password is required"),
  portal: z.enum(["general", "infertility"]),
});

function generateDeviceFingerprint(
  userAgent: string,
  device: any,
  os: any,
  client: any,
  userId?: number,
): string {
  // The internet address is left out: it changes, and the device must stay the same.
  const components = [
    "unknown",
    client.name || "unknown",
    os.name || "unknown",
    device.type || "unknown",
    userId ? `user-${userId}` : "anonymous",
  ];

  const fingerprint = crypto
    .createHash("sha256")
    .update(components.join("|"))
    .digest("hex");

  return fingerprint;
}

interface DeviceInfoType {
  ipAddress: string;
  userAgent: string;
  deviceFingerprint: string;
  readableFingerprint: string;
  osType: string;
  browserName: string;
  browserVersion: string;
  deviceType: string;
  deviceString: string;
}

function getDeviceInfo(
  userAgent: string,
  clientIp: string,
  userId?: number,
): DeviceInfoType {
  const detector = new DeviceDetector({
    clientIndexes: true,
    deviceIndexes: true,
    deviceAliasCode: false,
    deviceTrusted: true,
    maxUserAgentSize: 500,
  });

  const result = detector.detect(userAgent);

  const osName = result.os?.name || "Unknown";
  const osVersion = result.os?.version || "Unknown";
  let deviceType = result.device?.type || null;

  if (deviceType && typeof deviceType === "string") {
    deviceType =
      deviceType.charAt(0).toUpperCase() + deviceType.slice(1).toLowerCase();
  }

  if (
    !deviceType &&
    ((osName && ["Windows", "Mac OS", "Linux"].includes(osName)) ||
      result.os?.platform === "x64" ||
      result.os?.platform === "x86")
  ) {
    deviceType = "Desktop";
  }

  const deviceFingerprint = generateDeviceFingerprint(
    userAgent,
    result.device,
    result.os,
    result.client,
    userId,
  );

  const readableFingerprint = deviceFingerprint
    .substring(0, 12)
    .replace(/(.{2})/g, "$1:")
    .slice(0, -1)
    .toUpperCase();

  const deviceVendor = result.device?.brand || null;
  const deviceModel = result.device?.model || null;

  let deviceTypeDisplay = "Unknown Device";

  if (deviceVendor || deviceModel) {
    deviceTypeDisplay =
      [deviceVendor, deviceModel].filter(Boolean).join(" ").trim() ||
      "Unknown Device";

    if (
      deviceType &&
      !deviceTypeDisplay.toLowerCase().includes(deviceType.toLowerCase())
    ) {
      deviceTypeDisplay += ` (${deviceType})`;
    }
  } else if (result.client.name) {
    deviceTypeDisplay = `${result.client.name} ${
      result.client.version || ""
    }`.trim();
  }

  const osInfo = result.os.name
    ? `${result.os.name} ${result.os.version || ""}`.trim()
    : "Unknown OS";

  const deviceString = `${deviceTypeDisplay} on ${osInfo}`;

  return {
    ipAddress: clientIp,
    userAgent: userAgent,
    deviceFingerprint: deviceFingerprint,
    readableFingerprint: readableFingerprint,
    osType: result.os.name || "Unknown",
    browserName: result.client.name || "Unknown",
    browserVersion: result.client.version || "Unknown",
    deviceType: deviceType || "Unknown",
    deviceString,
  };
}

export async function POST(request: NextRequest) {
  let clientIp = "unknown";
  let userAgent = "Unknown";
  let attemptedUsername = "";

  try {
    // ✅ CSRF Validation for state-changing request
    const csrfValid = validateCSRFToken(request);
    if (!csrfValid) {
      return NextResponse.json<LoginResponse>(
        { success: false, error: "Invalid CSRF token" },
        { status: 403 },
      );
    }

    requireSessionSecret();

    // Get client IP and user agent early for security tracking
    clientIp = getClientIP(request.headers);

    userAgent = request.headers.get("user-agent") || "Unknown";

    // ✅ Check if IP is blocked
    const ipBlockCheck = clientIp === "unknown" ? { isBlocked: false } : await checkIPBlock(clientIp);
    if (ipBlockCheck.isBlocked) {
      await trackSuspiciousActivity({
        ipAddress: clientIp,
        action: "LOGIN_ATTEMPT_BLOCKED_IP",
        severity: "HIGH",
        metadata: {
          reason: ipBlockCheck.reason,
          blockedUntil: ipBlockCheck.blockedUntil,
        },
      });

      return NextResponse.json<LoginResponse>(
        {
          success: false,
          error:
            "Access denied. Your IP has been blocked due to suspicious activity.",
        },
        { status: 403 },
      );
    }

    const body = await request.json();

    // ✅ Validate with Zod
    const validation = loginSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json<LoginResponse>(
        {
          success: false,
          error: "Invalid request data",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { username, password } = validation.data;
    attemptedUsername = username;

    // Count before password hashing; PostgreSQL makes limits shared across workers.
    try {
      const usernameKey = crypto.createHash("sha256").update(username.toLowerCase()).digest("hex");
      const buckets = [{ key: `username:${usernameKey}`, bucket: "login-user", limit: 10, windowMs: 15 * 60_000 }];
      if (clientIp !== "unknown") buckets.push({ key: `ip:${clientIp}`, bucket: "login-ip", limit: 60, windowMs: 15 * 60_000 });
      for (const bucket of buckets) {
        const limit = await consumeRateLimit(bucket);
        if (!limit.allowed) return NextResponse.json<LoginResponse>(
          { success: false, error: "Too many login attempts. Please try again later." },
          { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
        );
      }
    } catch (error) {
      console.error("Login rate limit unavailable:", error);
      return NextResponse.json<LoginResponse>(
        { success: false, error: "Login is temporarily unavailable. Please try again." },
        { status: 503 },
      );
    }

    // ✅ Check for excessive failed login attempts
    const failedIPAttempts = clientIp === "unknown" ? 0 : await getFailedLoginAttempts(clientIp, 15);
    const failedUserAttempts = await getFailedLoginAttemptsForUser(
      username,
      15,
    );

    // The whole clinic shares one address, so a few mistyped passwords must not
    // lock everyone out. Each account has its own, lower limit above.
    if (failedIPAttempts >= 30) {
      await blockIP({
        ipAddress: clientIp,
        reason: "Excessive failed login attempts",
        description: `${failedIPAttempts} failed login attempts in 15 minutes`,
        durationHours: 1, // 1 hour block
        userAgent,
      });

      await trackSuspiciousActivity({
        ipAddress: clientIp,
        action: "RATE_LIMIT_LOGIN",
        severity: "HIGH",
        metadata: {
          attemptCount: failedIPAttempts,
          username,
        },
      });

      return NextResponse.json<LoginResponse>(
        {
          success: false,
          error:
            "Too many failed login attempts. Your IP has been temporarily blocked.",
        },
        { status: 429 },
      );
    }

    // Warn after 5 failed attempts for specific username
    if (failedUserAttempts >= 5) {
      await trackSuspiciousActivity({
        ipAddress: clientIp,
        action: "MULTIPLE_FAILED_LOGIN_USER",
        severity: "MEDIUM",
        metadata: {
          attemptCount: failedUserAttempts,
          username,
        },
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Find user and include staff data
      const user = await tx.user.findUnique({
        where: { username },
        include: {
          staff: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              fullName: true,
              role: true,
              specialization: true,
              email: true,
              phoneNumber: true,
              isActive: true,
              createdAt: true,
              updatedAt: true,
            },
          },
        },
      });

      // Compare exactly once before user existence/status branches. Existing
      // inactive users use their stored hash, just like active accounts.
      const isValidPassword = await bcrypt.compare(password, user?.password ?? DUMMY_PASSWORD_HASH);

      if (!user) {
        // ✅ Track failed login attempt (invalid username)
        await trackLoginAttempt({
          ipAddress: clientIp,
          username,
          success: false,
          userAgent,
          metadata: { reason: "Invalid username" },
        });
        throw new LoginRejection();
      }

      if (!isValidPassword) {
        // ✅ Track failed login attempt (wrong password)
        await trackLoginAttempt({
          ipAddress: clientIp,
          username,
          success: false,
          userAgent,
          metadata: { reason: "Invalid password" },
          account: { userId: user.id, device: getDeviceInfo(userAgent, clientIp, user.id) },
        });
        throw new LoginRejection();
      }

      if (!user.isActive) {
        // ✅ Track failed login attempt (inactive account)
        await trackLoginAttempt({
          ipAddress: clientIp,
          username,
          success: false,
          userAgent,
          metadata: { reason: "User account deactivated" },
          account: { userId: user.id, device: getDeviceInfo(userAgent, clientIp, user.id) },
        });
        throw new LoginRejection();
      }

      if (!user.staff.isActive) {
        // ✅ Track failed login attempt (inactive staff)
        await trackLoginAttempt({
          ipAddress: clientIp,
          username,
          success: false,
          userAgent,
          metadata: { reason: "Staff account inactive" },
          account: { userId: user.id, device: getDeviceInfo(userAgent, clientIp, user.id) },
        });
        throw new LoginRejection();
      }

      // ✅ Portal / Role enforcement
      const normalizedRole = normalizeRole(user.role);
      const isInfertilityRole =
        normalizedRole === SystemRole.RECEPTIONIST_INFERTILITY;
      if (body.portal === "general") {
        if (isInfertilityRole) {
          await trackLoginAttempt({
            ipAddress: clientIp,
            username,
            success: false,
            userAgent,
            metadata: {
              reason: "Wrong portal for role",
              attemptedPortal: body.portal,
            },
          });
          throw new LoginRejection("Please use the HSI Center Portal to log in.", 403);
        }
      }

      if (!canAccessPortal(user.role, body.portal)) {
        await trackLoginAttempt({
          ipAddress: clientIp,
          username,
          success: false,
          userAgent,
          metadata: {
            reason: "Unauthorized portal access",
            attemptedPortal: body.portal,
          },
        });
        throw new LoginRejection(
          body.portal === "infertility"
            ? "You are not authorized to access the HSI Center Portal."
            : "You are not authorized to access the Hospital Portal.",
          403,
        );
      }

      // Generate JWT token
      const sessionToken = createSessionToken(
        {
          userId: user.id,
          username: user.username,
          staffId: user.staff.id,
          fullName: user.staff.fullName,
          role: user.role, // Use User.role (system role: admin, system-admin, staff) NOT staff.role (hospital role: Doctor, Nurse)
          portal: body.portal,
        },
      );

      // Calculate expiration time
      const expiresAt = new Date(Date.now() + Math.min(sessionIdleMilliseconds(), sessionAbsoluteMilliseconds()));

      // Get device information
      const deviceInfo = getDeviceInfo(userAgent, clientIp, user.id);

      // Check if session with same device fingerprint exists
      const existingSession = await tx.session.findFirst({
        where: {
          userId: user.id,
          deviceFingerprint: deviceInfo.deviceFingerprint,
        },
      });

      // Remove expired sessions for this account before opening a new shift.
      // Without this, an expired session can leave yesterday's active shift
      // behind and the new login will incorrectly reuse it.
      const sessionsToDelete = await tx.session.findMany({
        where: {
          userId: user.id,
          OR: [
            { expiresAt: { lt: new Date() } },
            ...(existingSession ? [{ id: existingSession.id }] : []),
          ],
        },
        select: { id: true },
      });

      const sessionIdsToDelete = sessionsToDelete.map((session) => session.id);
      if (sessionIdsToDelete.length > 0) {
        await tx.activityLog.updateMany({
          where: { sessionId: { in: sessionIdsToDelete } },
          data: { sessionId: null },
        });
        await tx.session.deleteMany({
          where: { id: { in: sessionIdsToDelete } },
        });
      }

      // A new login starts a new cash shift only when no other device still
      // has a valid session for the same staff member.
      await closeActiveStaffCashShiftsIfNoUnexpiredSession({
        tx,
        staffId: user.staff.id,
        endedAt: new Date(),
        generalNotes: "Shift auto-closed before new login",
        infertilityNotes: "HSI Center shift auto-closed before new login",
      });

      // Create new session
      const session = await tx.session.create({
        data: {
          userId: user.id,
          token: storedSessionToken(sessionToken),
          portal: body.portal,
          expiresAt,
          ipAddress: deviceInfo.ipAddress,
          userAgent: deviceInfo.userAgent,
          deviceFingerprint: deviceInfo.deviceFingerprint,
          readableFingerprint: deviceInfo.readableFingerprint,
          osType: deviceInfo.osType,
          browserName: deviceInfo.browserName,
          browserVersion: deviceInfo.browserVersion,
          deviceType: deviceInfo.deviceType,
        },
      });

      // Log login activity
      await tx.activityLog.create({
        data: {
          userId: user.id,
          action: "LOGIN",
          description: `Staff member ${user.username} logged in from ${deviceInfo.deviceString}`,
          entityType: "User",
          entityId: user.id,
          ipAddress: deviceInfo.ipAddress,
          sessionId: session.id,
          deviceFingerprint: deviceInfo.deviceFingerprint,
          readableFingerprint: deviceInfo.readableFingerprint,
          deviceType: deviceInfo.deviceType,
          browserName: deviceInfo.browserName,
          browserVersion: deviceInfo.browserVersion,
          osType: deviceInfo.osType,
          timestamp: new Date(),
        },
      });

      // ✅ Auto-create/Ensure active shift for roles that handle cash
      const userRole = user.role.toLowerCase();
      const staffRole = user.staff.role.toLowerCase();

      // Roles that need cash tracking: system-admin, operator, receptionist, staff
      const needsShift =
        userRole === "system-admin" ||
        userRole === "operator" ||
        userRole === "receptionist" ||
        userRole === "staff" ||
        staffRole === "system-admin" ||
        staffRole === "operator" ||
        staffRole === "receptionist";

      if (needsShift) {
        if (body.portal === "infertility") {
          const { infertilityShiftService } = await import(
            "@/services/infertilityShiftService"
          );
          await infertilityShiftService.ensureActiveShift(user.staff.id, tx);
        } else {
          await shiftService.ensureActiveShift(user.staff.id, tx);
        }
      }

      // ✅ Track successful login attempt
      await trackLoginAttempt({
        ipAddress: clientIp,
        username,
        success: true,
        userAgent,
        metadata: {
          userId: user.id,
          staffId: user.staff.id,
          deviceFingerprint: deviceInfo.deviceFingerprint,
        },
      });

      const sessionUser: SessionUser = {
        id: user.id,
        username: user.username,
        role: user.role, // System role
        isActive: user.isActive,
        staffId: user.staff.id,
        firstName: user.staff.firstName,
        lastName: user.staff.lastName,
        fullName: user.staff.fullName,
        staffRole: user.staff.role, // Hospital role
        portal: body.portal,
        specialization: user.staff.specialization || undefined,
        email: user.staff.email || undefined,
        phoneNumber: user.staff.phoneNumber || undefined,
      };

      return {
        user: sessionUser,
        sessionToken,
        portal: body.portal as PortalType,
        expiresAt,
      };
    });

    const response = NextResponse.json<LoginResponse>(
      {
        success: true,
        message: "Login successful",
        user: result.user,
      },
      { status: 200 },
    );

    // Set httpOnly session cookie
    const cookieExpiry = new Date(verifySessionToken(result.sessionToken).exp! * 1000);

    response.cookies.set({
      name: "session",
      value: result.sessionToken,
      ...sessionCookieOptions(),
      expires: cookieExpiry,
    });

    // Set portal cookie for middleware/client sync
    response.cookies.set({
      name: "portal",
      value: result.portal,
      httpOnly: false,
      secure: sessionCookieOptions().secure,
      expires: cookieExpiry,
      sameSite: sessionCookieOptions().sameSite,
      path: "/",
    });

    // ✅ Ensure CSRF token is present in response
    return addCSRFTokenToResponse(request, response);
  } catch (error) {
    console.error("Login error:", {
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      ip: clientIp,
      username: attemptedUsername,
    });

    // ✅ Track failed login in catch block (for unexpected errors)
    // A rejected login is already counted where it was rejected.
    if (attemptedUsername && clientIp !== "unknown" && !(error instanceof LoginRejection)) {
      try {
        await trackLoginAttempt({
          ipAddress: clientIp,
          username: attemptedUsername,
          success: false,
          userAgent,
          metadata: {
            errorType: "exception",
            errorMessage:
              error instanceof Error ? error.message : "Unknown error",
          },
        });
      } catch (trackError) {
        console.error("Failed to track login attempt:", trackError);
      }
    }

    return NextResponse.json<LoginResponse>(
      {
        success: false,
        error:
          error instanceof LoginRejection ? error.message : "An error occurred during login",
      },
      { status: error instanceof LoginRejection ? error.status : 500 },
    );
  }
}
