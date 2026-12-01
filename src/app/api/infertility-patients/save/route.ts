import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAPIRequest } from "@/lib/apiAuthorization";
import { getAuthenticatedUserForAPI } from "@/lib/auth-validation";
import { validateCSRFToken } from "@/lib/csrfProtection";
import { operationalError } from "@/lib/operationalError";
import { PublicError } from "@/lib/publicError";
import { addPatientSchema, createInfertilityTestSchema } from "@/app/(authenticated)/infertility/types/schemas";
import { createInfertilityPatient, createInfertilityTest } from "@/services/infertilityService";
import { HsiSaveConflict, withHsiSaveRequest } from "@/services/hsiSaveRequest";
import { lockRegistrationSeries } from "@/services/registrationNumberLock";

const path = "/api/infertility-patients/save";
const schema = addPatientSchema.extend({
  requestId: z.string().uuid(),
  investigation: createInfertilityTestSchema.omit({ infertilityPatientId: true }).optional(),
});

export async function POST(request: NextRequest) {
  if (!validateCSRFToken(request)) return operationalError("csrf_rejected", path);
  const user = await getAuthenticatedUserForAPI();
  const denied = await authorizeAPIRequest(user, path, "POST");
  if (denied) return denied;
  if (!user?.staffId) return operationalError("role_required", path);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: "Review the patient and investigation fields, then try again.", details: parsed.error.flatten().fieldErrors }, { status: 400 });

  const { requestId, ...form } = parsed.data;
  const { patient, hospital, spouseInfo, medicalInfo, investigation } = form;
  const context = { sessionId: user.sessionId, deviceInfo: user.sessionDeviceInfo };
  try {
    const saved = await withHsiSaveRequest(user.id, requestId, "registration", form, async tx => {
      // Consistent lock order with the pathology transfer before allocating a case number.
      if (investigation) await lockRegistrationSeries(tx, "INFT");
      const created = await createInfertilityPatient(patient, hospital, spouseInfo, medicalInfo, user.staffId, user.id, context, tx);
      const order = investigation ? await createInfertilityTest({ ...investigation, infertilityPatientId: created.infertilityRecord.id }, user.staffId, user.id, context, tx) : null;
      return { infertilityRecord: created.infertilityRecord, infertilityTest: order?.infertilityTest ?? null };
    });
    return NextResponse.json({ success: true, ...saved }, { status: saved.replayed ? 200 : 201 });
  } catch (error) {
    if (error instanceof PublicError) return NextResponse.json({ success: false, error: error.message }, { status: error instanceof HsiSaveConflict ? 409 : 400 });
    return operationalError("save_unconfirmed", path);
  }
}
