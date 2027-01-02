import { requestIP } from "@/lib/clientIp";
import { sessionCookieOptions, sessionTokenLookup } from "@/lib/sessionSecurity";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { validateCSRFToken } from "@/lib/csrfProtection";
import type { LogoutResponse } from "@/types/auth";
import {
  closeActiveStaffCashShiftsIfNoUnexpiredSession,
} from "@/services/staffShiftClosureService";

export async function POST(request: NextRequest) {
  try {
    // ✅ CSRF Validation for state-changing request
    const csrfValid = validateCSRFToken(request);
    if (!csrfValid) {
      return NextResponse.json<LogoutResponse>(
        { success: false, error: "Invalid CSRF token" },
        { status: 403 }
      );
    }

    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session")?.value;

    if (!sessionToken) {
      return NextResponse.json<LogoutResponse>(
        { success: false, error: "No active session" },
        { status: 401 }
      );
    }

    await prisma.$transaction(async (tx) => {
      // Find and delete session
      const session = await tx.session.findFirst({
        where: sessionTokenLookup(sessionToken),
        include: { user: { include: { staff: true } } },
      });

      if (!session) {
        throw new Error("Session not found");
      }

      const logoutAt = new Date();

      if (session.user.staff) {
        const closedShifts = await closeActiveStaffCashShiftsIfNoUnexpiredSession({
          tx,
          staffId: session.user.staff.id,
          endedAt: logoutAt,
          generalNotes: "Shift auto-closed on logout",
          infertilityNotes: "HSI Center shift auto-closed on logout",
          excludedSessionId: session.id,
        });

        if (closedShifts?.generalShiftId) {
          await tx.activityLog.create({
            data: {
              userId: session.userId,
              action: "SHIFT_AUTO_CLOSED",
              description: `Shift #${closedShifts.generalShiftId} auto-closed on logout for ${session.user.username}`,
              entityType: "Shift",
              entityId: closedShifts.generalShiftId,
              ipAddress: requestIP(request.headers, session.ipAddress),
              sessionId: session.id,
              deviceFingerprint: session.deviceFingerprint,
              readableFingerprint: session.readableFingerprint,
              deviceType: session.deviceType,
              browserName: session.browserName,
              browserVersion: session.browserVersion,
              osType: session.osType,
              timestamp: logoutAt,
            },
          });
        }

        if (closedShifts?.infertilityShiftId) {
          await tx.activityLog.create({
            data: {
              userId: session.userId,
              action: "INFERTILITY_SHIFT_AUTO_CLOSED",
              description: `Infertility shift #${closedShifts.infertilityShiftId} auto-closed on logout for ${session.user.username}`,
              entityType: "InfertilityShift",
              entityId: closedShifts.infertilityShiftId,
              ipAddress: requestIP(request.headers, session.ipAddress),
              sessionId: session.id,
              deviceFingerprint: session.deviceFingerprint,
              readableFingerprint: session.readableFingerprint,
              deviceType: session.deviceType,
              browserName: session.browserName,
              browserVersion: session.browserVersion,
              osType: session.osType,
              timestamp: logoutAt,
            },
          });
        }
      }

      // Format device info for logging
      const deviceString = `${session.deviceType || "Unknown"} (${
        session.osType || "Unknown OS"
      }) using ${session.browserName || "Unknown Browser"}`;

      // Log logout activity
      await tx.activityLog.create({
        data: {
          userId: session.userId,
          action: "LOGOUT",
          description: `Staff member ${session.user.username} logged out from ${deviceString}`,
          entityType: "User",
          entityId: session.userId,
          ipAddress: requestIP(request.headers, session.ipAddress),
          sessionId: session.id,
          deviceFingerprint: session.deviceFingerprint,
          readableFingerprint: session.readableFingerprint,
          deviceType: session.deviceType,
          browserName: session.browserName,
          browserVersion: session.browserVersion,
          osType: session.osType,
          timestamp: logoutAt,
        },
      });

      // Delete the session
      await tx.session.delete({
        where: { id: session.id, token: session.token },
      });
    });

    const response = NextResponse.json<LogoutResponse>(
      {
        success: true,
        message: "Logged out successfully",
      },
      { status: 200 }
    );

    // Clear the session cookie
    response.cookies.set({
      name: "session",
      value: "",
      expires: new Date(0),
      ...sessionCookieOptions(),
      sameSite: sessionCookieOptions().sameSite,
    });

    // Clear the portal cookie
    response.cookies.set({
      name: "portal",
      value: "",
      expires: new Date(0),
      path: "/",
      httpOnly: false,
      secure: sessionCookieOptions().secure,
      sameSite: sessionCookieOptions().sameSite,
    });

    return response;
  } catch (error) {
    console.error("Logout error:", {
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json<LogoutResponse>(
      {
        success: false,
        error:
          "An error occurred during logout",
      },
      { status: 500 }
    );
  }
}
