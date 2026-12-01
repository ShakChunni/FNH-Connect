import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAPIRequest, parsePositiveIntegerId } from "@/lib/apiAuthorization";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import { validateCSRFToken } from "@/lib/csrfProtection";
import { operationalError } from "@/lib/operationalError";
import { isAdminRole } from "@/lib/roles";
import { PathologyTransferReviewRequired, reviewOrTransferPathology } from "@/services/pathologyHsiTransfer";

const path = "/api/pathology-patients/[id]/transfer";
const confirmation = z.object({ revision: z.string().regex(/^[a-f0-9]{64}$/), confirmClosedShifts: z.boolean() }).strict();
type Props = { params: Promise<{ id: string }> };

async function handle(request: NextRequest, { params }: Props) {
  const apply = request.method === "POST";
  if (apply && !validateCSRFToken(request)) return operationalError("csrf_rejected", path);
  const user = await getAuthenticatedUserForAPI();
  const denied = await authorizeAPIRequest(user, path, request.method);
  if (denied) return denied;
  if (!user || !isAdminRole(user.role)) return operationalError("role_required", path);
  const id = parsePositiveIntegerId((await params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ success: false, error: "Choose a valid pathology receipt." }, { status: 400 });
  const approval = apply ? confirmation.safeParse(await request.json().catch(() => null)) : undefined;
  if (approval && !approval.success) return NextResponse.json({ success: false, error: "Open a fresh transfer preview and confirm it." }, { status: 400 });
  try {
    return NextResponse.json({ success: true, data: await reviewOrTransferPathology(id, user.id, approval?.data) });
  } catch (error) {
    if (error instanceof PathologyTransferReviewRequired) return NextResponse.json({ success: false, error: error.message }, { status: 409 });
    return operationalError("transfer_unconfirmed", path);
  }
}

export const GET = handle;
export const POST = handle;
