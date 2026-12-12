import { authorizeAPIRequest } from "@/lib/apiAuthorization";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import { getInfertilityCashTrackingPage } from "@/services/adminInfertilityShiftService";
import { parseCashTrackingQuery } from "@/lib/cashTrackingPage";
import { isAdminRole } from "@/lib/roles";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserForAPI();
    const authorizationError = await authorizeAPIRequest(
      user,
      "/api/admin/infertility-cash-tracking",
      "GET",
    );
    if (authorizationError) return authorizationError;

    if (!user || !isAdminRole(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const input = parseCashTrackingQuery(request.nextUrl.searchParams);
    if (!input) {
      return NextResponse.json(
        { success: false, error: "Choose a valid date range and filters." },
        { status: 400 },
      );
    }

    const data = await getInfertilityCashTrackingPage(
      input.filters,
      input.page,
      input.pageSize,
    );

    return NextResponse.json(
      { success: true, data },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("GET /api/admin/infertility-cash-tracking error:", error);
    return NextResponse.json(
      { error: "Failed to fetch HSI Center cash tracking data" },
      { status: 500 },
    );
  }
}
