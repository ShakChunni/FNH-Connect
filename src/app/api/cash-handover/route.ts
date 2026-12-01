import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAPIRequest } from "@/lib/apiAuthorization";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import { operationalError } from "@/lib/operationalError";
import { canAccessPortal } from "@/lib/roles";
import { getCashHandover } from "@/services/cashHandover";

const path = "/api/cash-handover";
const period = z.enum(["active", "today", "last7days"]);

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUserForAPI();
  const denied = await authorizeAPIRequest(user, path);
  if (denied) return denied;
  if (!user?.staffId) return operationalError("role_required", path);
  const selected = period.safeParse(request.nextUrl.searchParams.get("period") ?? "active");
  if (!selected.success) return NextResponse.json({ success: false, error: "Choose a cash handover period." }, { status: 400 });
  try {
    const data = await getCashHandover(user.staffId, {
      general: canAccessPortal(user.role, "general"), infertility: canAccessPortal(user.role, "infertility"),
    }, selected.data);
    return NextResponse.json({ success: true, data });
  } catch { return operationalError("unavailable", path); }
}
