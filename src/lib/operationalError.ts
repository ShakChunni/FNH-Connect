import { NextResponse } from "next/server";

const messages = {
  session_required: [401, "Sign in again to continue."],
  portal_required: [403, "Open the matching portal for this action, then try again."],
  role_required: [403, "Your role cannot perform this action. Ask an administrator for help."],
  csrf_rejected: [403, "Your page security check expired. Refresh the page, then try again."],
  ip_blocked: [403, "This connection is blocked. Contact an administrator."],
  rate_limited: [429, "Too many requests. Wait a moment before trying again."],
  unavailable: [503, "The service is temporarily unavailable. Try again shortly."],
  save_unconfirmed: [500, "The save could not be confirmed. Retry the same save before creating another order."],
  transfer_unconfirmed: [500, "The transfer could not be confirmed. Review the transfer again before retrying."],
} as const;

const areas = ["infertility-patients", "infertility", "pathology-patients", "cash-handover", "admin", "auth", "dashboard", "patient-records", "admissions", "medicine-inventory", "profile", "shifts"];

/** Only stock messages and allowlisted route groups reach logs; no URLs, bodies or identities. */
export function operationalError(reason: keyof typeof messages, pathname: string, headers?: HeadersInit) {
  const [status, guidance] = messages[reason];
  const segment = pathname.split("/")[2];
  const area = pathname.startsWith("/api/") && areas.includes(segment) ? segment : "other";
  const reference = crypto.randomUUID().slice(0, 12).toUpperCase();
  console.warn("[operation]", JSON.stringify({ reference, reason, area, status }));
  return NextResponse.json({ success: false, error: `${guidance} Ref: ${reference}`, reference, reason }, { status, headers });
}
