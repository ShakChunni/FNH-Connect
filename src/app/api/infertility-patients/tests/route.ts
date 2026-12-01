import { publicErrorMessage } from "@/lib/publicError";
import { InfertilityBillingError } from "@/lib/infertilityBilling";
import { PublicError } from "@/lib/publicError";
import { z } from "zod";
import { HsiSaveConflict, withHsiSaveRequest } from "@/services/hsiSaveRequest";
import { operationalError } from "@/lib/operationalError";
import { authorizeAPIRequest } from "@/lib/apiAuthorization";
import { NextRequest, NextResponse } from "next/server";
import { validateCSRFToken, addCSRFTokenToResponse } from "@/lib/csrfProtection";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import * as infertilityService from "@/services/infertilityService";
import {
  infertilityTestFiltersSchema,
  createInfertilityTestSchema,
} from "@/app/(authenticated)/infertility/types/schemas";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserForAPI();
    const authorizationError = await authorizeAPIRequest(user, "/api/infertility-patients/tests", "GET");
    if (authorizationError) return authorizationError;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    
    const testNamesParam = searchParams.getAll("testNames[]");
    const legacyTestNamesParam = searchParams.get("testNames");
    const parsedLegacyTestNames = legacyTestNamesParam
      ? legacyTestNamesParam
          .split("|")
          .map((value) => value.trim())
          .filter(Boolean)
      : [];
    
    const validation = infertilityTestFiltersSchema.safeParse({
      search: searchParams.get("search") || undefined,
      startDate: searchParams.get("startDate") || undefined,
      endDate: searchParams.get("endDate") || undefined,
      status: searchParams.get("status") || undefined,
      orderedById: searchParams.get("orderedById") || undefined,
      doneById: searchParams.get("doneById") || undefined,
      testNames:
        testNamesParam.length > 0
          ? testNamesParam
          : parsedLegacyTestNames.length > 0
            ? parsedLegacyTestNames
            : undefined,
      infertilityPatientId: searchParams.get("infertilityPatientId") ? Number(searchParams.get("infertilityPatientId")) : undefined,
      page: searchParams.get("page") || undefined,
      limit: searchParams.get("limit") || undefined,
    });

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid query parameters",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await infertilityService.getInfertilityTests(validation.data);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof InfertilityBillingError) {
      return NextResponse.json({ success: false, error: publicErrorMessage(error) }, { status: 400 });
    }
    console.error("GET Infertility Tests error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch HSI Center tests" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // 1. Auth check
    const user = await getAuthenticatedUserForAPI();
    const authorizationError = await authorizeAPIRequest(user, "/api/infertility-patients/tests", "POST");
    if (authorizationError) return authorizationError;
    if (!user || !user.staffId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    // 2. CSRF validation
    if (!validateCSRFToken(request)) {
      return operationalError("csrf_rejected", "/api/infertility-patients/tests");
    }

    // 3. Read body & validate
    const body = await request.json().catch(() => null);

    const validation = createInfertilityTestSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request data",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    // Capture device info
    const ipAddress = request.headers.get("x-forwarded-for") || "Unknown IP";

    // 4. Create via service
    const context = {
        sessionId: user.sessionId,
        deviceInfo: {
          ipAddress,
          deviceFingerprint: user.sessionDeviceInfo.deviceFingerprint,
          readableFingerprint: user.sessionDeviceInfo.readableFingerprint,
          deviceType: user.sessionDeviceInfo.deviceType,
          browserName: user.sessionDeviceInfo.browserName,
          browserVersion: user.sessionDeviceInfo.browserVersion,
          osType: user.sessionDeviceInfo.osType,
        },
    };
    const requestKey = request.headers.get("Idempotency-Key");
    if (requestKey) {
      const key = z.string().uuid().safeParse(requestKey);
      if (!key.success) return NextResponse.json({ success: false, error: "Invalid save reference. Reopen the order and try again." }, { status: 400 });
      const saved = await withHsiSaveRequest(user.id, key.data, "investigation", validation.data, async tx => {
        const result = await infertilityService.createInfertilityTest(validation.data, user.staffId, user.id, context, tx);
        // A receipt is independent of administrative case status. Only advance an initial status.
        await tx.infertilityPatient.updateMany({
          where: { id: validation.data.infertilityPatientId, OR: [{ status: null }, { status: { in: ["Active", "Pending"] } }] },
          data: { status: "Investigation Ordered", lastModifiedBy: user.staffId },
        });
        return result;
      });
      return NextResponse.json({ success: true, ...saved }, { status: saved.replayed ? 200 : 201 });
    }
    const result = await infertilityService.createInfertilityTest(validation.data, user.staffId, user.id, context);

    const response = NextResponse.json({ success: true, data: result }, { status: 201 });
    return addCSRFTokenToResponse(request, response);
  } catch (error) {
    if (error instanceof PublicError) {
      return NextResponse.json({ success: false, error: publicErrorMessage(error) }, { status: error instanceof HsiSaveConflict ? 409 : 400 });
    }
    return operationalError("save_unconfirmed", "/api/infertility-patients/tests");
  }
}
